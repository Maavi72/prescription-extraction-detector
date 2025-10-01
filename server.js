const express = require("express");
const { spawn } = require("child_process");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const cors = require("cors");

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const upload = multer({ dest: "uploads/" });

// HTML Interface
app.get("/", (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Prescription Medicine Detector</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                min-height: 100vh;
                padding: 20px;
            }
            
            .container {
                max-width: 1200px;
                margin: 0 auto;
                background: white;
                border-radius: 15px;
                box-shadow: 0 20px 40px rgba(0,0,0,0.1);
                overflow: hidden;
            }
            
            .header {
                background: linear-gradient(135deg, #2c3e50, #3498db);
                color: white;
                padding: 30px;
                text-align: center;
            }
            
            .header h1 {
                font-size: 2.5rem;
                margin-bottom: 10px;
            }
            
            .header p {
                font-size: 1.1rem;
                opacity: 0.9;
            }
            
            .content {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 30px;
                padding: 30px;
            }
            
            @media (max-width: 768px) {
                .content {
                    grid-template-columns: 1fr;
                }
            }
            
            .upload-section {
                background: #f8f9fa;
                padding: 25px;
                border-radius: 10px;
                border: 2px dashed #dee2e6;
            }
            
            .result-section {
                background: #f8f9fa;
                padding: 25px;
                border-radius: 10px;
            }
            
            .upload-area {
                text-align: center;
                padding: 40px 20px;
                border: 2px dashed #3498db;
                border-radius: 10px;
                background: #ecf0f1;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            
            .upload-area:hover {
                background: #d6eaf8;
                border-color: #2980b9;
            }
            
            .upload-area i {
                font-size: 3rem;
                color: #3498db;
                margin-bottom: 15px;
            }
            
            .file-input {
                display: none;
            }
            
            .upload-btn {
                background: linear-gradient(135deg, #3498db, #2980b9);
                color: white;
                border: none;
                padding: 12px 30px;
                border-radius: 25px;
                font-size: 1rem;
                cursor: pointer;
                transition: all 0.3s ease;
                margin-top: 15px;
            }
            
            .upload-btn:hover {
                transform: translateY(-2px);
                box-shadow: 0 5px 15px rgba(52, 152, 219, 0.4);
            }
            
            .upload-btn:disabled {
                background: #bdc3c7;
                cursor: not-allowed;
                transform: none;
                box-shadow: none;
            }
            
            .preview {
                margin-top: 20px;
                text-align: center;
            }
            
            .preview img {
                max-width: 100%;
                max-height: 200px;
                border-radius: 10px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.1);
            }
            
            .result-card {
                background: white;
                padding: 20px;
                border-radius: 10px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.1);
                margin-bottom: 20px;
            }
            
            .medicines-list {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                margin: 15px 0;
            }
            
            .medicine-tag {
                background: #2ecc71;
                color: white;
                padding: 8px 15px;
                border-radius: 20px;
                font-size: 0.9rem;
                font-weight: 500;
            }
            
            .interaction-item {
                background: #fff3cd;
                border-left: 4px solid #ffc107;
                padding: 15px;
                margin: 10px 0;
                border-radius: 5px;
            }
            
            .interaction-high {
                background: #f8d7da;
                border-left-color: #dc3545;
            }
            
            .interaction-medium {
                background: #fff3cd;
                border-left-color: #ffc107;
            }
            
            .interaction-low {
                background: #d1ecf1;
                border-left-color: #17a2b8;
            }
            
            .loading {
                text-align: center;
                padding: 20px;
            }
            
            .spinner {
                border: 4px solid #f3f3f3;
                border-top: 4px solid #3498db;
                border-radius: 50%;
                width: 40px;
                height: 40px;
                animation: spin 1s linear infinite;
                margin: 0 auto 15px;
            }
            
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
            
            .hidden {
                display: none;
            }
            
            .section-title {
                color: #2c3e50;
                margin-bottom: 20px;
                font-size: 1.3rem;
                border-bottom: 2px solid #3498db;
                padding-bottom: 10px;
            }
            
            .stats {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 15px;
                margin: 20px 0;
            }
            
            .stat-card {
                background: white;
                padding: 15px;
                border-radius: 10px;
                text-align: center;
                box-shadow: 0 3px 10px rgba(0,0,0,0.1);
            }
            
            .stat-number {
                font-size: 2rem;
                font-weight: bold;
                color: #3498db;
            }
            
            .stat-label {
                font-size: 0.9rem;
                color: #7f8c8d;
                margin-top: 5px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>💊 Prescription Medicine Detector</h1>
                <p>Upload a prescription image to detect medicines and check interactions</p>
            </div>
            
            <div class="content">
                <div class="upload-section">
                    <h2 class="section-title">Upload Prescription</h2>
                    <div class="upload-area" id="uploadArea">
                        <div>
                            <i>📁</i>
                            <h3>Click to upload prescription image</h3>
                            <p>Supports JPG, PNG, JPEG formats</p>
                            <button class="upload-btn" onclick="document.getElementById('fileInput').click()">
                                Choose File
                            </button>
                        </div>
                    </div>
                    
                    <input type="file" id="fileInput" class="file-input" accept="image/*" onchange="handleFileSelect(event)">
                    
                    <div class="preview" id="previewContainer">
                        <img id="previewImage" src="" alt="Preview">
                    </div>
                    
                    <button class="upload-btn" id="processBtn" onclick="processImage()" disabled>
                        Process Prescription
                    </button>
                </div>
                
                <div class="result-section">
                    <h2 class="section-title">Analysis Results</h2>
                    <div id="loading" class="loading hidden">
                        <div class="spinner"></div>
                        <p>Processing your prescription...</p>
                    </div>
                    
                    <div id="results">
                        <div class="result-card">
                            <p style="text-align: center; color: #7f8c8d;">
                                Upload a prescription image to see results
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <script>
            let selectedFile = null;
            
            function handleFileSelect(event) {
                const file = event.target.files[0];
                if (file) {
                    selectedFile = file;
                    const preview = document.getElementById('previewImage');
                    const previewContainer = document.getElementById('previewContainer');
                    const processBtn = document.getElementById('processBtn');
                    
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        preview.src = e.target.result;
                        previewContainer.classList.remove('hidden');
                        processBtn.disabled = false;
                    }
                    reader.readAsDataURL(file);
                }
            }
            
            function processImage() {
                if (!selectedFile) return;
                
                const loading = document.getElementById('loading');
                const results = document.getElementById('results');
                const processBtn = document.getElementById('processBtn');
                
                loading.classList.remove('hidden');
                results.innerHTML = '';
                processBtn.disabled = true;
                
                const formData = new FormData();
                formData.append('prescription', selectedFile);
                
                fetch('/upload', {
                    method: 'POST',
                    body: formData
                })
                .then(response => response.json())
                .then(data => {
                    loading.classList.add('hidden');
                    processBtn.disabled = false;
                    displayResults(data);
                })
                .catch(error => {
                    loading.classList.add('hidden');
                    processBtn.disabled = false;
                    results.innerHTML = \`
                        <div class="result-card">
                            <h3 style="color: #e74c3c;">Error</h3>
                            <p>\${error.message}</p>
                        </div>
                    \`;
                });
            }
            
            function displayResults(data) {
                const results = document.getElementById('results');
                
                if (!data.success) {
                    results.innerHTML = \`
                        <div class="result-card">
                            <h3 style="color: #e74c3c;">Processing Error</h3>
                            <p>\${data.error}</p>
                        </div>
                    \`;
                    return;
                }
                
                let html = \`
                    <div class="stats">
                        <div class="stat-card">
                            <div class="stat-number">\${data.detected_medicines.length}</div>
                            <div class="stat-label">Medicines Found</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">\${data.interactions.length}</div>
                            <div class="stat-label">Interactions</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">\${data.candidates_found.length}</div>
                            <div class="stat-label">OCR Candidates</div>
                        </div>
                    </div>
                \`;
                
                // Display detected medicines
                if (data.detected_medicines.length > 0) {
                    html += \`
                        <div class="result-card">
                            <h3>✅ Detected Medicines</h3>
                            <div class="medicines-list">
                                \${data.detected_medicines.map(med => \`
                                    <div class="medicine-tag">\${med}</div>
                                \`).join('')}
                            </div>
                        </div>
                    \`;
                } else {
                    html += \`
                        <div class="result-card">
                            <h3>❌ No Medicines Detected</h3>
                            <p>No medicines were found in the prescription image.</p>
                        </div>
                    \`;
                }
                
                // Display interactions
                if (data.interactions.length > 0) {
                    const hasRiskyInteractions = data.interactions.some(i => 
                        i.severity === 'high' || i.severity === 'major' || i.severity === 'contraindicated'
                    );
                    
                    html += \`
                        <div class="result-card">
                            <h3>\${hasRiskyInteractions ? '⚠️ Drug Interactions' : '💊 Drug Interactions'}</h3>
                            \${data.interactions.map(interaction => {
                                let severityClass = 'interaction-low';
                                if (interaction.severity === 'high' || interaction.severity === 'major' || interaction.severity === 'contraindicated') {
                                    severityClass = 'interaction-high';
                                } else if (interaction.severity === 'moderate') {
                                    severityClass = 'interaction-medium';
                                }
                                
                                return \`
                                    <div class="interaction-item \${severityClass}">
                                        <strong>\${interaction.medicine1} + \${interaction.medicine2}</strong>
                                        <p>\${interaction.interaction}</p>
                                        <small>Severity: \${interaction.severity}</small>
                                    </div>
                                \`;
                            }).join('')}
                        </div>
                    \`;
                }
                
                // Display OCR text
                if (data.extracted_text && data.extracted_text.trim()) {
                    html += \`
                        <div class="result-card">
                            <h3>📝 Extracted Text</h3>
                            <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; font-family: monospace; white-space: pre-wrap; max-height: 200px; overflow-y: auto;">
                                \${data.extracted_text}
                            </div>
                        </div>
                    \`;
                }
                
                results.innerHTML = html;
            }
            
            // Drag and drop functionality
            const uploadArea = document.getElementById('uploadArea');
            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.style.background = '#d6eaf8';
                uploadArea.style.borderColor = '#2980b9';
            });
            
            uploadArea.addEventListener('dragleave', (e) => {
                e.preventDefault();
                uploadArea.style.background = '#ecf0f1';
                uploadArea.style.borderColor = '#3498db';
            });
            
            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.style.background = '#ecf0f1';
                uploadArea.style.borderColor = '#3498db';
                
                const file = e.dataTransfer.files[0];
                if (file && file.type.startsWith('image/')) {
                    document.getElementById('fileInput').files = e.dataTransfer.files;
                    handleFileSelect({ target: { files: e.dataTransfer.files } });
                }
            });
        </script>
    </body>
    </html>
    `);
});

// Your existing upload endpoint
app.post("/upload", upload.single("prescription"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No prescription image uploaded" });
  }

  console.log("Processing image:", req.file.path);

  const python = spawn("python", [
    "medicine_processor.py",
    req.file.path
  ]);

  let data = "";
  let errorData = "";

  python.stdout.on("data", (chunk) => {
    data += chunk.toString();
  });

  python.stderr.on("data", (err) => {
    errorData += err.toString();
    console.error("Python stderr:", err.toString());
  });

  python.on("close", (code) => {
    // Clean up uploaded file
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.log("Python process exited with code:", code);
    console.log("Python stdout:", data);
    console.log("Python stderr:", errorData);
    
    try {
      const result = JSON.parse(data);
      res.json(result);
    } catch (e) {
      console.error("Error parsing Python output:", e);
      res.status(500).json({ 
        error: "Error processing prescription image",
        details: errorData,
        rawOutput: data
      });
    }
  });
});

app.listen(port, () => {
  console.log("Server running on http://localhost:" + port);
  console.log("Open your browser and visit: http://localhost:3000");
});