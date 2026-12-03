# Build & Shipping Procedure — Multi-Class Image & Video AI System (XLAV Lab #03)

This procedure provides the complete lifecycle to design, train, integrate, verify, document, and package the **Multi-Class Image & Video Processing System** required by [XLAV-CQ-LQN-TH03-Lab03-v1.0.docx.pdf](file:///C:/Users/Windows/Downloads/XLAV-CQ-LQN-TH03-Lab03-v1.0.docx.pdf), mapped directly onto your [XLAV_3](file:///C:/Users/Windows/XLAV_3) workspace.

---

## 1. End-to-End Target Architecture

The assignment requires a closed-loop pipeline connecting **Lab #01 (Traditional OpenCV Image Processing)** $\rightarrow$ **Lab #03 (Multi-Class Neural Network, $C \ge 3$)** $\rightarrow$ **Interactive UI (Image, `.mp4` Video, and Bonus Real-Time Webcam)**.

```mermaid
flowchart LR
    subgraph Input["1. Input Sources"]
        IMG["Static Image (.jpg, .png)"]
        VID["Video File (.mp4)"]
        CAM["Live Stream (Webcam / RTSP Bonus)"]
    end

    subgraph Preproc["2. Module 1: OpenCV Lab #01 Pipeline"]
        COL["Color Transform (Gray, HSV, CLAHE, Brightness/Contrast)"]
        GEO["Geometric Transform (Rotate, Scale, Flip, Crop)"]
        SMO["Image Smoothing (Mean, Gaussian, Median, Bilateral)"]
        COL --> GEO --> SMO
    end

    subgraph Model["3. Module 2: Multi-Class AI (C >= 3)"]
        TEN["Resize 224x224 & Normalize"]
        CNN["Multi-Class CNN / Backbone (Logits z_1..z_C)"]
        SMX["Softmax Probability Distribution"]
        TEN --> CNN --> SMX
    end

    subgraph UI["4. Interactive Dashboard & Export"]
        CMP["Side-by-Side Original vs Processed View"]
        TOP["Top-1 Class + Confidence % + Latency (ms)"]
        BAR["All-Class Probability Bar Chart"]
        EXP["Snapshot & Annotated Image/Video Export"]
    end

    Input --> Preproc
    Preproc --> CMP
    Preproc --> Model
    Model --> TOP
    Model --> BAR
    UI --> EXP
```

> [!IMPORTANT]
> **Gap Analysis Against Current `XLAV_3` UI:** Your existing React frontend in [XLAV_3](file:///C:/Users/Windows/XLAV_3) already provides static image upload, live webcam inference, Top-K probability bars, processing latency (`ms`), and custom REST API connectivity ([classifier.ts](file:///C:/Users/Windows/XLAV_3/src/services/classifier.ts)). To reach **100% + bonus marks** for Lab #03, you must add:
> 1. **A trained custom multi-class model ($C \ge 3$)** served via a Python FastAPI + OpenCV + PyTorch backend (or unified Python UI).
> 2. **Module 1 interactive OpenCV controls** (Color, Geometric, Smoothing sliders) with a **side-by-side Original vs. Processed** comparison view.
> 3. **`.mp4` Video File Mode** alongside static images, plus **Annotated Image/Video Snapshot Export**.

---

## 2. Phase-by-Phase Execution Procedure

### Phase 1 — Dataset Curation & Freeze (`II.1 - Lựa chọn tập dữ liệu`)

1. **Select a Clear Domain ($C \ge 3$ classes)**:
   - Recommended high-accuracy options: **Hand Gestures** (*Rock / Paper / Scissors* — 3–5 classes), **Facial Expressions** (*Happy / Neutral / Sad / Surprise* — 4 classes), or **Everyday Desk Objects** (*Cup / Mouse / Phone / Glasses / Pen* — 5 classes).
   - Aim for **300–1,000+ images per class** across varied lighting, backgrounds, and angles so OpenCV preprocessing measurably helps during ablation experiments.
2. **Standardize Directory & Stratified Split (`70% / 15% / 15%`)**:
   - Organize into `dataset/train/<class_name>/`, `dataset/val/<class_name>/`, and `dataset/test/<class_name>/` using a fixed random seed (`seed=42`) for reproducibility.
3. **Document & Freeze Backup Link**:
   - Write a dataset summary table (source, total images, per-class counts, resolution range, sample grid).
   - Archive the dataset `.zip` and upload it to a **public Google Drive folder** ("Anyone with the link can view").

> [!WARNING]
> **Strict Timestamp Rule:** Once uploaded and submitted, **never edit, rename, or re-upload** either the Google Drive dataset archive or the demo video after the deadline. Graders check Google Drive/YouTube modification timestamps.

---

### Phase 2 — Model Upgrade & Training (`II.1 - Nâng cấp & Đánh giá mô hình`)

1. **Upgrade Architecture from Binary (Lab #02) to Multi-Class ($C \ge 3$)**:
   - **Backbone**: Either upgrade your Lab #02 CNN (add `Conv2d -> BatchNorm2d -> ReLU -> MaxPool2d` blocks + `AdaptiveAvgPool2d(1)` + `Dropout(0.3)`) or fine-tune a lightweight backbone (`MobileNetV3-Small` / `ResNet18`).
   - **Output Layer**: Replace `Linear(D, 1) + Sigmoid` with `Linear(D, C)` producing raw logits $\mathbf{z} \in \mathbb{R}^C$.
   - **Loss Function**: Replace `BCEWithLogitsLoss` with `nn.CrossEntropyLoss()` (which fuses `LogSoftmax` + `NLLLoss` for numerical stability). During inference, apply $\text{Softmax}(\mathbf{z})$ to obtain class probabilities $\sum_{k=1}^C \hat{p}_k = 1$.
2. **Train with Checkpointing & Learning Curves**:
   - Train in a clean Jupyter Notebook (`notebooks/train_eval_lab03.ipynb` — notebooks are explicitly allowed in `source/`).
   - Log per-epoch `train_loss`, `val_loss`, `train_acc`, and `val_acc`; save the best checkpoint (`models/best_multiclass_model.pt` or `.onnx`).
3. **Run Comprehensive Evaluation (`II.1` & `II.3`)**:
   - Evaluate on the held-out `test` split and export high-resolution plots for the report:
     - **$C \times C$ Confusion Matrix** (raw counts and row-normalized `%`).
     - Per-class **Precision, Recall, F1-Score**, plus Macro-F1 and Overall Accuracy (`sklearn.metrics.classification_report`).
     - Training vs. Validation Loss & Accuracy curves.

---

### Phase 3 — OpenCV Traditional Processing Pipeline (`II.2 - Module 1`)

Implement a deterministic, modular Python module (`backend/preprocessing.py`) using `cv2` so every slider in the UI maps cleanly to Lab #01 operations:

| Required Lab #01 Category | Controls / Parameters to Expose in UI | OpenCV Implementation (`cv2`) |
| :--- | :--- | :--- |
| **1. Color Transformation** (*Biến đổi màu*) | Color mode (`Original RGB`, `Grayscale`, `CLAHE Equalized`), Brightness ($\beta \in [-80, 80]$), Contrast ($\alpha \in [0.5, 2.0]$), Saturation / Gamma ($\gamma \in [0.4, 2.5]$) | `cv2.convertScaleAbs`, `cv2.cvtColor(..., COLOR_BGR2LAB)` + `cv2.createCLAHE`, LUT gamma curve |
| **2. Geometric Transformation** (*Biến đổi hình học*) | Rotation angle ($\theta \in [-45^\circ, 45^\circ]$), Zoom/Scale ($s \in [0.5, 1.5]$), Flip (`None`, `Horizontal`, `Vertical`) | `cv2.getRotationMatrix2D` + `cv2.warpAffine`, `cv2.flip`, `cv2.resize` |
| **3. Image Smoothing** (*Thuật toán làm trơn ảnh*) | Filter selector (`None`, `Mean / Box`, `Gaussian`, `Median`, `Bilateral`), Kernel size ($k \in \{3, 5, 7, 9, 11\}$ odd), Sigma ($\sigma$) | `cv2.blur`, `cv2.GaussianBlur`, `cv2.medianBlur`, `cv2.bilateralFilter` |

> [!TIP]
> Feed the **processed image** (output of `Module 1`) directly into `Module 2` (the multi-class classifier). This fulfills the requirement for a closed-loop end-to-end pipeline and lets you demonstrate live in your demo video how denoising a noisy image or applying CLAHE to a dark image rescues a wrong prediction!

---

### Phase 4 — Interactive System Integration (`II.2 - Hệ thống tương tác`)

You have two clean architectural choices for shipping the interactive system:

- **Option A — Full-Stack Web App (Keep [XLAV_3](file:///C:/Users/Windows/XLAV_3) React UI + Add Python FastAPI Backend)**:
  1. Create `backend/app.py` (FastAPI + OpenCV + PyTorch) exposing:
     - `POST /process-and-predict` (accepts image frame + Module 1 OpenCV slider parameters; returns Base64 processed image, Top-1 label, all-$C$ probabilities, and `processing_time_ms`).
     - `POST /process-video` (processes uploaded `.mp4` videos through the same OpenCV + PyTorch pipeline and returns an annotated `.mp4` for preview & download).
  2. Extend [StudioWorkspace.tsx](file:///C:/Users/Windows/XLAV_3/src/components/StudioWorkspace.tsx) with:
     - **Module 1 OpenCV Control Drawer** (Color, Geometric, Smoothing sliders).
     - **Side-by-Side Original vs. Processed View**.
     - **`.mp4` Video Upload Mode** + **Annotated Snapshot/Video Export** button.
- **Option B — Single-Process Python UI (Streamlit / Gradio / PyQt)**:
  - Build a single Python app (`app.py`) if you prefer zero Node.js build steps when the grader runs `source/`. *(Note: Both React+FastAPI and Streamlit/Gradio satisfy Section II.2 as long as setup instructions are clear and temporary/compiled folders like `node_modules/` and `dist/` are excluded from `source/`.)*

#### Verification Checklist for Module 1 & Module 2:
- [ ] **File Mode — Static Image**: `.jpg` / `.png` upload works end-to-end.
- [ ] **File Mode — Video**: `.mp4` upload runs frame inference and overlays Top-1 class + confidence `%` onto frames.
- [ ] **Real-Time Mode (Bonus)**: Live webcam stream applies selected Module 1 filters and displays live multi-class predictions + FPS/latency.
- [ ] **Module 1 Comparison**: Original frame and OpenCV-processed frame are displayed side-by-side.
- [ ] **Module 2 Outputs**: Top-1 class, confidence `%`, processing time (`ms`), full $C$-class probability bar chart, and **Snapshot & Export** button (saves annotated image/video) all work.

---

### Phase 5 — Experimental Analysis & Report Writing (`II.3 - Báo cáo`)

Create both `MSSV_report_th03.docx` (or LaTeX) and `MSSV_report_th03.pdf` containing:

1. **System Architecture Block Diagram**: `Input (Image / Video / Webcam) → OpenCV Preprocessing → Multi-Class CNN → Interactive Dashboard`.
2. **Dataset & Training Summary**: Dataset description, backup Google Drive URL, architecture diagram/table, hyperparameters, and learning curves.
3. **Comparative Analysis #1 — Binary (Lab #02) vs. Multi-Class (Lab #03)**:
   - **Loss Function**: Binary Cross-Entropy $\mathcal{L}_{\text{BCE}} = -[y\log\hat{y} + (1-y)\log(1-\hat{y})]$ with Sigmoid vs. Multi-Class Cross-Entropy $\mathcal{L}_{\text{CE}} = -\sum_{k=1}^C y_k \log \frac{e^{z_k}}{\sum_{j=1}^C e^{z_j}}$ with Softmax.
   - **Gradient & Weight Updates**: Show that while both yield the elegant logit residual form $\frac{\partial \mathcal{L}}{\partial z_k} = \hat{p}_k - y_k$, in multi-class classification every $\hat{p}_k$ couples **all $C$ logits** through the shared normalization partition $\sum_{j=1}^C e^{z_j}$, updating $C$ weight vectors $\mathbf{w}_1, \dots, \mathbf{w}_C$ simultaneously on every backward pass.
   - **Computational Complexity**: Classifier head parameters scale from $\mathcal{O}(D)$ to $\mathcal{O}(D \cdot C)$; Softmax adds $\mathcal{O}(C)$ exponentials per sample; data requirements and inter-class decision boundaries grow from $1$ hyperplane to $\binom{C}{2}$ pairwise boundaries.
4. **Comparative Analysis #2 — OpenCV Preprocessing Ablation Study**:
   - Evaluate your test set (plus synthetic perturbations: Gaussian/salt-and-pepper noise, low illumination, $\pm 20^\circ$ rotation) **with vs. without** OpenCV filters:
     - Report Accuracy, Macro-F1, Mean Confidence %, and Total Processing Time (`ms`).
     - Discuss trade-offs (e.g., Median blur dramatically restores accuracy under salt-and-pepper noise, whereas overly large Gaussian kernels $k \ge 11$ blur high-frequency edges and lower confidence).
5. **Confusion Matrix & UI Demonstration**:
   - Include the $C \times C$ Confusion Matrix, annotated UI screenshots for every feature, **pseudocode / algorithmic descriptions** (strictly **no raw source code** pasted into the report!), the **public Demo Video URL**, and the **Self-Evaluation Table (`0–100%`)**.

---

### Phase 6 — Code Cleanup & Final Packaging (`III - Bài nộp`)

1. **Comment Source Code**: Add concise inline comments explaining key OpenCV calls, tensor preprocessing, model layers, loss/metrics, and UI callbacks.
2. **Purge Build & Temporary Artifacts**:
   - Remove `node_modules/`, `dist/`, `__pycache__/`, `.pytest_cache/`, `.venv/`, `.ipynb_checkpoints/`, and temporary output videos.
   - Include `requirements.txt` (and `package.json` if keeping React) plus a concise `README.md` inside `source/`.
3. **Build Exact Submission Archive (`MSSV_th03.zip`)**:

```text
MSSV_th03.zip
├── doc/
│   ├── MSSV_report_th03.docx      # Editable source (.doc / .docx / .odt / .tex)
│   └── MSSV_report_th03.pdf       # Exported PDF report
└── source/
    ├── README.md                  # Environment setup & run commands
    ├── requirements.txt           # Python dependencies
    ├── notebooks/
    │   └── train_eval_lab03.ipynb # Commented training & evaluation notebook
    ├── backend/                   # OpenCV Module 1 + Multi-Class Model API
    └── frontend/                  # Interactive UI source (clean, no node_modules/dist)
```

4. **Final Pre-Submission Sanity Test**:
   - Unzip `MSSV_th03.zip` into a fresh temporary folder, install dependencies from scratch, launch the app, verify static image, `.mp4` video, live webcam, and snapshot export, and test both Google Drive/YouTube links in an **Incognito browser window**.
