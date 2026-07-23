# Rice Leaf Disease Detection — Model Notes

## Dataset
- **Sumber**: [Rice Leaf Disease Image](https://www.kaggle.com/datasets/nirmalsankalana/rice-leaf-disease-image) (Kaggle, by nirmalsankalana)
- **Total gambar**: 5.932
- **Kelas**: 4 (Bacterialblight, Blast, Brownspot, Tungro)
- **Distribusi kelas**:
  | Kelas | Jumlah |
  |---|---|
  | Bacterialblight | 1584 |
  | Blast | 1440 |
  | Brownspot | 1600 |
  | Tungro | 1308 |
- **Split**: 70% train (4150) / 15% val (889) / 15% test (893), stratified per kelas menggunakan `split-folders` (seed=42)

## Catatan Eksplorasi Data
- Ukuran gambar bervariasi, mayoritas 300x300, ada beberapa variasi kecil lain (di-resize ke 224x224 saat preprocessing)
- **Perbedaan gaya foto antar kelas**: kelas Bacterialblight, Blast, dan Brownspot didominasi foto close-up dengan background blur, sementara Tungro didominasi foto wide-shot yang menampilkan konteks rumpun tanaman secara keseluruhan. Ini berpotensi menyebabkan model belajar dari gaya foto alih-alih gejala penyakit — divalidasi lebih lanjut lewat Grad-CAM (lihat bagian Explainability di bawah).

## Arsitektur Model
- **Base model**: MobileNetV2 (pretrained ImageNet, `include_top=False`)
- **Head**: GlobalAveragePooling2D → Dense(128, relu) → Dropout(0.3) → Dense(4, softmax)
- **Strategi training**: Transfer learning dengan base model di-freeze (belum dilakukan fine-tuning unfreeze)
- **Augmentasi** (khusus data training): rotation ±30°, width/height shift 0.2, horizontal flip, zoom 0.2, brightness [0.8, 1.2]
- **Optimizer**: Adam (lr=0.001)
- **Callback**: EarlyStopping (monitor val_loss, patience=5, restore_best_weights=True), ModelCheckpoint (save_best_only=True)

## Hasil Training
- Training berhenti otomatis di sekitar epoch 24 (EarlyStopping)
- **Best val_loss**: 0.0130 (epoch 14), val_accuracy 99.66%

## Hasil Evaluasi (Test Set — 893 gambar, belum pernah dilihat model)
- **Test Accuracy**: 99.22%
- **Test Loss**: 0.0178

| Kelas | Precision | Recall | F1-Score | Support |
|---|---|---|---|---|
| Bacterialblight | 0.98 | 1.00 | 0.99 | 239 |
| Blast | 1.00 | 0.97 | 0.98 | 217 |
| Brownspot | 1.00 | 1.00 | 1.00 | 240 |
| Tungro | 1.00 | 1.00 | 1.00 | 197 |
| **Macro avg** | **0.99** | **0.99** | **0.99** | 893 |

**Catatan**: Blast adalah satu-satunya kelas dengan recall di bawah 1.00 (0.97) — sekitar 6-7 gambar Blast salah diklasifikasikan sebagai kelas lain.

## Explainability (Grad-CAM)
Visualisasi Grad-CAM pada layer konvolusi terakhir (`Conv_1`) dilakukan untuk memverifikasi bahwa model belajar dari gejala visual yang relevan, bukan dari artefak gaya foto:

- **Bacterialblight**: heatmap fokus tepat pada garis kecoklatan/kering di tengah daun — sangat presisi
- **Blast**: heatmap kurang presisi, cenderung menyebar ke tekstur daun secara umum alih-alih fokus tepat ke bercak kecil — konsisten dengan recall yang sedikit lebih rendah (0.97) untuk kelas ini
- **Brownspot**: heatmap fokus tepat pada titik-titik bercak coklat — sangat presisi
- **Tungro**: heatmap fokus pada bagian daun yang menguning/oranye (gejala khas), bukan pada elemen latar seperti air sawah — mengkonfirmasi model tidak "curang" belajar dari gaya foto wide-shot

**Kesimpulan**: 3 dari 4 kelas menunjukkan area fokus yang sangat relevan secara agronomis. Kelas Blast diidentifikasi sebagai area yang paling bisa ditingkatkan, kemungkinan karena ukuran bercak yang kecil relatif terhadap frame gambar.

## File Output
- `models/rice_model_final.keras` — model final
- `models/rice_class_indices.json` — mapping index kelas ke label
- `reports/figures/rice_confusion_matrix.png`
- `reports/figures/gradcam_*.png`

## Known Limitations & Next Steps
- Belum dilakukan fine-tuning (unfreeze layer base model) — berpotensi meningkatkan performa kelas Blast
- Belum dibandingkan dengan arsitektur lain (misal EfficientNetB0) sebagai benchmark
- Perbedaan gaya foto antar kelas dalam dataset sumber merupakan keterbatasan bawaan data, bukan hasil eksperimen ini