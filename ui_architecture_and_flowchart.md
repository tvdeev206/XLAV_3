# SpectraVision UI — Project Role & Architecture Flowchart (`XLAV_3`)

## 1. What Part of the Project Is This UI?

The **SpectraVision** React web app in [`src/`](./src) is the **Interactive Frontend Dashboard (`Stage 4` / `Section II.2 — Hệ thống tương tác`)** of the **XLAV Lab #03 Multi-Class Image & Video AI System** (detailed in [`lab03_ai_system_procedure.md`](./lab03_ai_system_procedure.md) and packaged as `source/frontend/` in the final submission).

Within the 4-part end-to-end project architecture, here is where it sits:

| Project Layer | Lab #03 Role | Status in Workspace |
| :--- | :--- | :--- |
| **1. Input Acquisition** | Static images, batch datasets, `.mp4` video, and live webcam stream | Static images, batch queue, and live webcam are **built in this UI**; `.mp4` upload is planned |
| **2. Module 1 (Lab #01 OpenCV)** | Color, Geometric, and Smoothing image preprocessing (`backend/preprocessing.py`) | **Pending backend + UI sliders** (currently UI computes client-side `224×224` crop, RGB stats, and Sobel saliency heatmap in [`src/utils/imageAnalysis.ts`](./src/utils/imageAnalysis.ts)) |
| **3. Module 2 (Lab #03 Multi-Class AI)** | Custom trained CNN/Backbone ($C \ge 3$) + Softmax served via FastAPI (`backend/app.py`) | **UI bridge ready** via Custom REST API mode in [`src/services/classifier.ts`](./src/services/classifier.ts); currently runs standalone in-browser **MobileNet v2 (WebGL)** for instant testing |
| **4. Interactive Dashboard & Export** | **This UI (`SpectraVision`)** — visual inspection, Top-$K$ Softmax bars, latency (`ms`), live HUD, session audit history, and CSV/JSON export | **Implemented** across [`src/App.tsx`](./src/App.tsx) and [`src/components/`](./src/components) |

---

## 2. Flowchart of the Current UI (`SpectraVision`)

```mermaid
flowchart TD
    Boot(["App Boot (main.tsx -> App.tsx)"]) --> Init["Load Theme & Settings from localStorage + Warm Up TF.js MobileNet v2 + Auto-Classify Sample 1"]
    Init --> Shell["Header Navigation & Global Controls (Header.tsx)"]

    %% Global Controls
    Shell -->|"Engine & API Button"| Modal["ApiSettingsModal: Select MobileNet v2 or Custom REST API + Test Ping"]
    Modal -->|"Save Settings"| ReEval{"Image Open in Studio?"}
    ReEval -->|"Yes"| Pipeline
    ReEval -->|"No"| Shell
    Shell -->|"Global Ctrl+V Paste"| FileCount

    %% 4 Workspace Tabs
    Shell -->|"Tab 1"| Studio["Classify Studio (StudioWorkspace.tsx)"]
    Shell -->|"Tab 2"| Batch["Batch Queue (BatchWorkspace.tsx)"]
    Shell -->|"Tab 3"| Camera["Live Camera (LiveCameraWorkspace.tsx)"]
    Shell -->|"Tab 4"| History["History & Metrics (HistoryWorkspace.tsx)"]

    %% Studio Inputs
    Studio --> StudioIn["Input: Drag & Drop / File Picker / Image URL / 6 Benchmark Samples"]
    StudioIn --> FileCount{"Multiple Files?"}
    FileCount -->|"Single Image"| Pipeline
    FileCount -->|"Multiple Images"| BatchLoop

    %% Batch Flow
    Batch --> BatchIn["Select Multiple Files or Run 6-Sample Demo Batch"]
    BatchIn --> BatchLoop["Sequential Queue Loop with Live Progress Bar"]
    BatchLoop --> Pipeline

    %% Live Camera Flow
    Camera --> CamStart["Enable Webcam Stream (getUserMedia, Select Camera, FPS, Mirror)"]
    CamStart --> CamLoop["Interval Loop (1.5 / 4 / 8 FPS): Classify Live Video Frame"]
    CamLoop --> EngineRouter
    CamStart -->|"Capture Snapshot"| Pipeline

    %% Core Analysis & Inference Pipeline
    subgraph Core["Core Image Analysis & Dual Inference Pipeline"]
        Pipeline["analyzeImageElement (imageAnalysis.ts): 224x224 Center Crop, Thumbnail, Brightness/Contrast, 5 HEX Colors, Sobel Saliency Heatmap"]
        Pipeline --> EngineRouter{"Active Engine Mode? (classifier.ts)"}

        EngineRouter -->|"In-Browser AI"| TFCheck{"TF.js WebGL Ready?"}
        TFCheck -->|"Ready"| MobileNet["MobileNet v2 Inference (1,000 ImageNet Classes)"]
        TFCheck -->|"Offline / Blocked"| Heuristic["Offline Heuristic Fallback (Filename Preset or RGB Scene Cues)"]

        EngineRouter -->|"Custom REST API"| RestAPI["POST Multipart FormData or JSON Base64 to Python/Cloud Endpoint + Normalize JSON"]

        MobileNet --> Record["Build ClassificationRecord: Top-K Softmax, Latency (ms), Threshold Verdict (Pass vs Review)"]
        Heuristic --> Record
        RestAPI --> Record
    end

    %% Outputs & Cross-Tab Routing
    Record -->|"Live Frame Only"| CamHUD["Update Live Video HUD & Real-Time Softmax Bars"]
    Record -->|"Completed Image / Batch / Snapshot"| SaveHist["Append to Session History (Max 100 Records)"]

    SaveHist --> StudioView["ConfidenceResultsPanel & Viewport: Zoom, Heatmap Overlay, 224x224 Crop Guide, Top-K Bars, Telemetry"]
    SaveHist --> BatchView["Batch Grid / Table View: Filter All / Passed / Flagged + Search"]
    SaveHist --> HistView["History Dashboard: 4 KPI Cards, Frequent Classes Chart, Searchable Audit Log"]

    %% Cross-Tab Inspect & Exports
    BatchView -->|"Click Inspect"| Studio
    HistView -->|"Click Inspect"| Studio
    StudioView --> Export(["Export Results: Copy JSON / Download CSV / Download JSON (exportResults.ts)"])
    BatchView --> Export
    HistView --> Export
```

---

## 3. Key UI Component Responsibilities

- **[`src/App.tsx`](./src/App.tsx)**: Root state coordinator managing active tab routing, `localStorage` persistence, global `Ctrl+V` clipboard paste, batch queue execution, and the 100-item session history.
- **[`src/components/Header.tsx`](./src/components/Header.tsx) & [`src/components/ApiSettingsModal.tsx`](./src/components/ApiSettingsModal.tsx)**: Top navigation bar, live model/API status indicator, light/dark theme toggle, and configuration modal (including endpoint ping test and a FastAPI starter template).
- **[`src/components/StudioWorkspace.tsx`](./src/components/StudioWorkspace.tsx) & [`src/components/ConfidenceResultsPanel.tsx`](./src/components/ConfidenceResultsPanel.tsx)**: Single-image inspection stage (zoom, saliency focus heatmap overlay, `224×224` crop frame) paired with Top-$K$ (`3/5/8`) probability bars, dynamic confidence threshold slider (`5%–95%`), image telemetry, and single-record export.
- **[`src/components/BatchWorkspace.tsx`](./src/components/BatchWorkspace.tsx)**: Multi-image sequential processor with Pass/Review outlier filtering, Grid/Table toggle, bulk CSV/JSON export, and 1-click drill-down back into Studio.
- **[`src/components/LiveCameraWorkspace.tsx`](./src/components/LiveCameraWorkspace.tsx)**: Real-time browser webcam inference (`1.5`, `4`, or `8` FPS) with live HUD overlay, dynamic probability bars, and **Capture & Inspect in Studio**.
- **[`src/components/HistoryWorkspace.tsx`](./src/components/HistoryWorkspace.tsx)**: Session analytics dashboard computing Total Classified, Pass Rate %, Mean Top-1 Confidence, Mean Latency (`ms`), class frequency distribution, and a searchable audit table.
- **[`src/services/classifier.ts`](./src/services/classifier.ts)**: Dual inference engine supporting local WebGL-accelerated TensorFlow.js `MobileNet v2` (with automatic offline heuristic fallback) and custom REST API endpoints (`multipart/form-data` or `JSON Base64`).
- **[`src/utils/imageAnalysis.ts`](./src/utils/imageAnalysis.ts) & [`src/utils/exportResults.ts`](./src/utils/exportResults.ts)**: Client-side canvas preprocessing (`224×224` center crop, luminance/contrast metrics, dominant chromatic HEX palette, Sobel saliency heatmap) and CSV/JSON report download helpers.
