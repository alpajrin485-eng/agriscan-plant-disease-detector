# Corn/Maize Leaf Disease Detection — Model Notes

## Dataset
- **Sumber**: [Corn or Maize Leaf Disease Dataset](https://www.kaggle.com/datasets/smaranjitghose/corn-or-maize-leaf-disease-dataset) (Kaggle, by smaranjitghose)
- **Total gambar**: 4.188
- **Kelas**: 4 (Blight, Common_Rust, Gray_Leaf_Spot, Healthy)
- **Distribusi kelas** (class imbalance signifikan):
  | Kelas | Jumlah | % dari Total |
  |---|---|---|
  | Blight | 1146 | 27.4% |
  | Common_Rust | 1306 | 31.2% |
  | Gray_Leaf_Spot | 574 | 13.7% |
  | Healthy | 1162 | 27.7% |
- **Split**: 70% train (2930) / 15% val (626) / 15% test (632), stratified per kelas menggunakan `split-folders` (seed=42)

## Catatan Eksplorasi Data
- Ukuran gambar sangat bervariasi (mayoritas 256x256, tapi ada outlier ekstrem seperti 1489x3264 dari foto HP orientasi potret) — lebih tidak terstandardisasi dibanding dataset padi
- **Variasi konteks foto antar kelas**: Blight didominasi foto "studio" (daun dipetik, diletakkan di atas permukaan buatan), Common_Rust foto lapangan dengan tangan manusia terlihat memegang daun, Gray_Leaf_Spot dan Healthy foto lapangan tanpa elemen tambahan. Divalidasi lewat Grad-CAM bahwa model tetap fokus pada gejala, bukan konteks foto.
- **Class imbalance signifikan**: Gray_Leaf_Spot hanya 44% dari jumlah kelas terbesar (Common_Rust) — ditangani dengan class weighting.

## Arsitektur Model
- **Base model**: MobileNetV2 (pretrained ImageNet, `include_top=False`)
- **Head**: GlobalAveragePooling2D → Dense(128, relu) → Dropout(0.3) → Dense(4, softmax)
- **Augmentasi** (khusus data training): rotation ±30°, width/height shift 0.2, horizontal flip, zoom 0.2, brightness [0.8, 1.2]
- **Class Weighting**: `compute_class_weight('balanced')` — Gray_Leaf_Spot mendapat bobot 1.827, lebih dari 2x lipat dibanding Common_Rust (0.801)
- **Optimizer**: Adam (lr=0.001)
- **Callback**: EarlyStopping (monitor val_loss, patience=5, restore_best_weights=True), ModelCheckpoint (save_best_only=True)

## Hasil Training (Model Final — Baseline, Base Model Freeze)
- Training berhenti otomatis di epoch 23 (EarlyStopping)
- **Best val_loss**: 0.1678, val_accuracy ~93%

## Hasil Evaluasi (Test Set — 632 gambar)
- **Test Accuracy**: 93.99%
- **Test Loss**: 0.1744

| Kelas | Precision | Recall | F1-Score | Support |
|---|---|---|---|---|
| Blight | 0.88 | 0.93 | 0.90 | 173 |
| Common_Rust | 0.97 | 0.99 | 0.98 | 197 |
| Gray_Leaf_Spot | 0.90 | 0.72 | 0.80 | 87 |
| Healthy | 0.99 | 1.00 | 1.00 | 175 |
| **Macro avg** | **0.93** | **0.91** | **0.92** | 632 |

**Catatan**: Gray_Leaf_Spot adalah kelas dengan performa terlemah (F1 0.80), konsisten di semua eksperimen yang dilakukan. Kesalahan dominan: 21 dari 87 gambar Gray_Leaf_Spot salah diklasifikasikan sebagai Blight.

## Eksperimen Tambahan — Fine-Tuning (Unfreeze 20 Layer Terakhir)
Dicoba untuk meningkatkan performa Gray_Leaf_Spot dengan unfreeze 20 layer terakhir MobileNetV2 dan learning rate lebih rendah (1e-5).

**Hasil**: Recall Gray_Leaf_Spot membaik (0.77→0.84), namun precision menurun (0.82→0.73) akibat meningkatnya kesalahan klasifikasi Blight sebagai Gray_Leaf_Spot (13→24 kasus). F1-score kelas ini nyaris tidak berubah (0.79→0.78), dan akurasi keseluruhan sedikit menurun (93.51%→92.41%).

**Keputusan**: Model final yang dipilih adalah versi **base model freeze (tanpa fine-tuning)**, karena performa lebih seimbang secara keseluruhan dan precision lebih baik. Eksperimen ini mengkonfirmasi bahwa keterbatasan utama berasal dari kemiripan visual bawaan antara Blight dan Gray_Leaf_Spot, bukan dari kapasitas representasi model.

## Explainability (Grad-CAM)
Visualisasi Grad-CAM pada layer konvolusi terakhir (`Conv_1`):

- **Blight**: heatmap terpusat tajam pada satu area kering di tengah daun
- **Common_Rust**: heatmap terpusat pada area bintik oranye/karat, confidence sedikit lebih rendah (80.6%) mengindikasikan ambiguitas ringan
- **Gray_Leaf_Spot**: heatmap **menyebar luas** mengikuti pola garis-garis gejala di sepanjang daun, alih-alih terpusat di satu titik
- **Healthy**: heatmap merata pada tekstur daun bersih tanpa gejala, confidence 100%

**Temuan kunci**: Perbedaan karakteristik spasial heatmap antara Blight (terpusat) dan Gray_Leaf_Spot (menyebar) memberikan penjelasan mekanistik atas mengapa kedua kelas ini paling sering tertukar dalam confusion matrix — ketika pola garis Gray_Leaf_Spot kurang jelas terlihat, model cenderung salah mengenali area kecoklatan sebagai pola terpusat khas Blight.

## File Output
- `models/corn_model_final.keras` — model final (base model freeze)
- `models/corn_baseline_best.keras` — checkpoint terbaik selama training
- `models/corn_class_indices.json` — mapping index kelas ke label
- `reports/figures/corn_confusion_matrix_final.png`
- `reports/figures/gradcam_corn_*.png`

## Perbandingan dengan Model Padi

| Aspek | Padi | Corn |
|---|---|---|
| Test Accuracy | 99.22% | 93.99% |
| Class Balance | Cukup seimbang | Imbalance signifikan |
| Konsistensi Foto | Cukup konsisten | Variasi tinggi |
| Kelas Terlemah | Blast (F1 0.98) | Gray_Leaf_Spot (F1 0.80) |

Perbedaan performa ini mencerminkan karakteristik dataset, bukan perbedaan kualitas eksperimen — corn memiliki tantangan nyata (imbalance, variasi visual) yang tidak dimiliki dataset padi.

## Known Limitations & Next Steps
- Fine-tuning tidak memberikan perbaikan signifikan pada Gray_Leaf_Spot — perlu dicoba dengan learning rate berbeda atau layer unfreeze yang berbeda jumlahnya sebagai eksperimen lanjutan
- Data tambahan khusus Gray_Leaf_Spot berpotensi membantu, namun belum dieksplorasi karena keterbatasan sumber
- Variasi gaya foto antar kelas dalam dataset sumber merupakan keterbatasan bawaan data