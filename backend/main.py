"""
Backend API untuk Plant Disease Detector
Mendukung deteksi penyakit padi (rice) dan jagung (corn)
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import tensorflow as tf
import numpy as np
from PIL import Image
import io
import json
import os

app = FastAPI(title="Plant Disease Detector API")

# Izinkan akses dari frontend (nanti disesuaikan dengan domain asli saat deploy)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Konfigurasi path model ---
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")

CONFIDENCE_THRESHOLD = 0.6  # di bawah ini, dianggap "tidak yakin"

# --- Load kedua model saat API pertama kali start ---
print("Loading model padi...")
rice_model = tf.keras.models.load_model(os.path.join(MODELS_DIR, "rice_model_final.keras"))
with open(os.path.join(MODELS_DIR, "rice_class_indices.json")) as f:
    rice_class_indices = json.load(f)
rice_idx_to_class = {v: k for k, v in rice_class_indices.items()}

print("Loading model jagung...")
corn_model = tf.keras.models.load_model(os.path.join(MODELS_DIR, "corn_model_final.keras"))
with open(os.path.join(MODELS_DIR, "corn_class_indices.json")) as f:
    corn_class_indices = json.load(f)
corn_idx_to_class = {v: k for k, v in corn_class_indices.items()}

print("Semua model berhasil dimuat!")

# --- Rekomendasi penanganan per penyakit (statis, bukan hasil ML) ---
RECOMMENDATIONS = {
    # Padi
    "Bacterialblight": "Gunakan varietas tahan, kurangi pemupukan nitrogen berlebih, dan aplikasikan bakterisida berbahan tembaga jika serangan parah.",
    "Blast": "Aplikasikan fungisida berbahan aktif tricyclazole, hindari kelembaban berlebih, dan gunakan varietas tahan blas.",
    "Brownspot": "Perbaiki drainase lahan, aplikasikan pupuk kalium yang cukup, dan gunakan fungisida jika diperlukan.",
    "Tungro": "Kendalikan vektor wereng hijau, cabut dan musnahkan tanaman terinfeksi, tanam varietas tahan tungro.",
    # Jagung
    "Blight": "Rotasi tanaman, gunakan varietas tahan, dan aplikasikan fungisida berbahan aktif azoxystrobin jika diperlukan.",
    "Common_Rust": "Gunakan varietas tahan karat, aplikasikan fungisida jika serangan terjadi di awal fase pertumbuhan.",
    "Gray_Leaf_Spot": "Rotasi tanaman dengan non-inang, kelola sisa tanaman, dan pertimbangkan fungisida pada kondisi kelembaban tinggi.",
    "Healthy": "Tanaman dalam kondisi sehat. Lanjutkan praktik budidaya yang baik dan pantau secara berkala.",
}


def predict_image(model, img_bytes, idx_to_class):
    """Fungsi umum untuk preprocessing gambar dan menjalankan prediksi."""
    try:
        img = Image.open(io.BytesIO(img_bytes)).convert("RGB").resize((224, 224))
    except Exception:
        raise HTTPException(status_code=400, detail="File yang diunggah bukan gambar yang valid.")

    img_array = np.expand_dims(np.array(img) / 255.0, axis=0)
    pred = model.predict(img_array)[0]
    class_idx = int(np.argmax(pred))
    confidence = float(pred[class_idx])

    return class_idx, confidence


@app.get("/")
def root():
    return {"message": "Plant Disease Detector API aktif. Gunakan endpoint /predict/rice atau /predict/corn."}


@app.post("/predict/rice")
async def predict_rice(file: UploadFile = File(...)):
    contents = await file.read()
    class_idx, confidence = predict_image(rice_model, contents, rice_idx_to_class)

    if confidence < CONFIDENCE_THRESHOLD:
        return {
            "status": "uncertain",
            "message": "Gambar tidak dikenali dengan jelas. Coba foto ulang dengan pencahayaan lebih baik dan fokus pada bagian daun yang bergejala.",
        }

    disease = rice_idx_to_class[class_idx]
    return {
        "status": "success",
        "plant": "rice",
        "disease": disease,
        "confidence": round(confidence * 100, 2),
        "recommendation": RECOMMENDATIONS.get(disease, "Tidak ada rekomendasi tersedia."),
    }


@app.post("/predict/corn")
async def predict_corn(file: UploadFile = File(...)):
    contents = await file.read()
    class_idx, confidence = predict_image(corn_model, contents, corn_idx_to_class)

    if confidence < CONFIDENCE_THRESHOLD:
        return {
            "status": "uncertain",
            "message": "Gambar tidak dikenali dengan jelas. Coba foto ulang dengan pencahayaan lebih baik dan fokus pada bagian daun yang bergejala.",
        }

    disease = corn_idx_to_class[class_idx]
    return {
        "status": "success",
        "plant": "corn",
        "disease": disease,
        "confidence": round(confidence * 100, 2),
        "recommendation": RECOMMENDATIONS.get(disease, "Tidak ada rekomendasi tersedia."),
    }