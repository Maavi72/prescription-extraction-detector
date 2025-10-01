import sys
import json
import re
import pickle
import traceback
from PIL import Image, ImageEnhance, ImageFilter
from rapidfuzz import process as rf_process, fuzz as rf_fuzz

print("DEBUG: Starting medicine processor...", file=sys.stderr)

# Try to import OCR libraries
try:
    import pytesseract
    TESSERACT_AVAILABLE = True
    print("DEBUG: Tesseract available", file=sys.stderr)
except ImportError:
    TESSERACT_AVAILABLE = False
    print("DEBUG: Tesseract not available", file=sys.stderr)

try:
    from doctr.models import ocr_predictor
    from doctr.io import DocumentFile
    DOCTR_AVAILABLE = True
    doctr_model = ocr_predictor(pretrained=True)
    print("DEBUG: DocTR available", file=sys.stderr)
except ImportError:
    DOCTR_AVAILABLE = False
    print("DEBUG: DocTR not available", file=sys.stderr)

# Load the complete trained model
try:
    with open('proper_medicine_model.pkl', 'rb') as f:
        model_data = pickle.load(f)
    print(f"DEBUG: Complete model loaded - Medicines: {len(model_data['medicine_database'])}, Interactions: {len(model_data['interaction_database'])}", file=sys.stderr)
except Exception as e:
    print(f"DEBUG: Error loading complete model: {e}", file=sys.stderr)
    model_data = {'medicine_database': {}, 'interaction_database': {}, 'brand_generic_mapping': {}}

def _norm(s: str) -> str:
    if not isinstance(s, str):
        return ""
    s = s.lower()
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"[^a-z0-9\s\-]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def replace_ocr_digits(s: str) -> str:
    mapping = str.maketrans({'0':'o','1':'l','5':'s','2':'z','6':'g','8':'b','4':'a','9':'g'})
    return s.translate(mapping)

def strip_dosage_suffix(s: str) -> str:
    return re.sub(r'(?i)(mg|ml|mcg|tab|tabs|cap|caps|tablet|tablets|syrup|inj|injection|supp|suppository)\.?$', '', s)

def preprocess_image(image_path):
    try:
        image = Image.open(image_path)
        if image.mode != 'L':
            image = image.convert('L')
        image = ImageEnhance.Contrast(image).enhance(2.0)
        image = ImageEnhance.Sharpness(image).enhance(2.0)
        image = image.filter(ImageFilter.MedianFilter(3))
        return image
    except Exception:
        return Image.open(image_path).convert('RGB')

def doctr_extract(image_path):
    if not DOCTR_AVAILABLE:
        return ""
    try:
        img = preprocess_image(image_path)
        doc = DocumentFile.from_images(image_path)
        res = doctr_model(doc)
        lines = []
        for page in res.pages:
            for block in page.blocks:
                for line in block.lines:
                    lines.append(" ".join([w.value for w in line.words]))
        return "\n".join(lines)
    except Exception as e:
        print(f"DEBUG: DocTR error: {e}", file=sys.stderr)
        return ""

def pytesseract_extract(image_path):
    if not TESSERACT_AVAILABLE:
        return ""
    try:
        img = preprocess_image(image_path)
        return pytesseract.image_to_string(img, config=r'--oem 3 --psm 6')
    except Exception as e:
        print(f"DEBUG: Tesseract error: {e}", file=sys.stderr)
        return ""

def extract_text(image_path):
    outputs = []
    for extractor in (doctr_extract, pytesseract_extract):
        txt = extractor(image_path)
        if txt and txt.strip():
            outputs.append(txt)
    return "\n".join(outputs)

def extract_medicine_candidates(text):
    if not text:
        return []
    tokens = re.findall(r"[A-Za-z][A-Za-z\-]{2,}", text)
    cleaned = []
    for t in tokens:
        t = strip_dosage_suffix(replace_ocr_digits(t.strip()))
        if len(t) >= 3:
            cleaned.append(t)
    seen, final = set(), []
    for c in cleaned:
        if c.lower() not in seen:
            seen.add(c.lower())
            final.append(c)
    return final

def enhanced_medicine_matching(candidates):
    med_map = model_data['medicine_database']
    if not med_map:
        return []
    med_keys = list(med_map.keys())
    results = []
    for candidate in candidates:
        norm_candidate = _norm(candidate)
        best_match = rf_process.extractOne(norm_candidate, med_keys, scorer=rf_fuzz.WRatio)
        if best_match and best_match[1] >= 75:
            results.append(med_map[best_match[0]])
    return list(set(results))

def check_interactions(medicines, threshold=75):
    rows = []
    
    severity_rank = {
        "minor": 1,
        "moderate": 2,
        "major": 3,
        "serious": 4,
        "contraindicated": 5,
        "high": 5
    }

    for i in range(len(medicines)):
        for j in range(i + 1, len(medicines)):
            a, b = medicines[i], medicines[j]
            na, nb = _norm(a), _norm(b)

            best_match = None
            best_rank = 0

            for key, level in model_data['interaction_database'].items():
                sim1a = rf_fuzz.ratio(na, key[0])
                sim1b = rf_fuzz.ratio(nb, key[1])
                sim2a = rf_fuzz.ratio(na, key[1])
                sim2b = rf_fuzz.ratio(nb, key[0])

                if (sim1a >= threshold and sim1b >= threshold) or (sim2a >= threshold and sim2b >= threshold):
                    level_lower = level.lower()
                    rank = severity_rank.get(level_lower, 0)

                    if rank > best_rank:
                        best_match = {
                            "medicine1": a,
                            "medicine2": b,
                            "interaction": level,
                            "severity": level_lower
                        }
                        best_rank = rank

            if best_match:
                rows.append(best_match)
            else:
                rows.append({
                    "medicine1": a,
                    "medicine2": b,
                    "interaction": "No interaction found",
                    "severity": "none"
                })

    return rows

def process_image(image_path):
    try:
        print(f"DEBUG: Processing image: {image_path}", file=sys.stderr)
        
        # Extract text using both OCR engines
        extracted_text = extract_text(image_path)
        print(f"DEBUG: Extracted text: {extracted_text}", file=sys.stderr)
        
        # Extract medicine candidates
        candidates = extract_medicine_candidates(extracted_text)
        print(f"DEBUG: Candidates found: {candidates}", file=sys.stderr)
        
        # Enhanced medicine matching
        medicines = enhanced_medicine_matching(candidates)
        print(f"DEBUG: Medicines matched: {medicines}", file=sys.stderr)
        
        # Check interactions
        interactions = check_interactions(medicines) if medicines else []
        
        result = {
            'success': True,
            'extracted_text': extracted_text,
            'detected_medicines': medicines,
            'interactions': interactions,
            'candidates_found': candidates
        }
        
        return json.dumps(result)
        
    except Exception as e:
        error_msg = f"Error in process_image: {str(e)}"
        print(f"DEBUG: {error_msg}", file=sys.stderr)
        error_result = {
            'success': False,
            'error': error_msg
        }
        return json.dumps(error_result)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({'success': False, 'error': 'No image path provided'}))
        sys.exit(1)
    
    image_path = sys.argv[1]
    result = process_image(image_path)
    print(result)