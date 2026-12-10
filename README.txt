# WebGIS Kesesuaian Lokasi PLTS – Kabupaten Indramayu

## Isi project
- `index.html` : struktur halaman dashboard
- `style.css` : desain dan tata letak
- `script.js` : peta Leaflet, filter, pencarian, popup, statistik
- `data/batas_administrasi.geojson` : batas administrasi kecamatan
- `data/hasil_kesesuaian_plts.geojson` : hasil akhir pengolahan
- `data/tutupan_lahan.geojson` : tutupan lahan (Interpretasi Citra SPOT 6-7 Tahun 2017)
- `data/lst.geojson` : suhu permukaan (LST) dalam 4 rentang, 25-45 °C
- `data/iklim.geojson` : curah hujan bulanan/tahunan dan radiasi matahari per kecamatan

## Cara menjalankan
1. Ekstrak folder project.
2. Buka folder `WEBGIS_PLTS_Indramayu` melalui VS Code.
3. Pastikan ekstensi **Live Server** terpasang.
4. Klik kanan `index.html` → **Open with Live Server**.
5. Pastikan perangkat terhubung ke internet karena Leaflet, Google Fonts, OpenStreetMap, dan citra Esri dimuat dari layanan eksternal.

Jangan membuka `index.html` langsung melalui `file://`, karena browser dapat memblokir pembacaan GeoJSON melalui `fetch()`.

## Fitur
- Peta interaktif Leaflet
- Basemap OpenStreetMap dan citra satelit
- Layer hasil kesesuaian dan batas administrasi
- Filter kelas kesesuaian
- Pencarian kecamatan
- Popup atribut saat poligon diklik
- Statistik jumlah poligon dan persentase per kelas
- Zoom dan reset tampilan

## Catatan data
Statistik dashboard menghitung **jumlah fitur/poligon**, bukan luas wilayah. Nilai kelas dibaca dari atribut `Keterangan` pada GeoJSON hasil akhir. Untuk analisis luas per kelas, diperlukan perhitungan luas geometri pada proyeksi yang sesuai.

## Pembaruan data pendukung
- Layer tambahan (tutupan lahan, LST, curah hujan & radiasi) bisa diaktifkan dari panel "Data pendukung".
- Layer iklim punya 3 mode tampilan: curah hujan tahunan, radiasi matahari, dan kelas iklim. Popup kecamatan menampilkan grafik curah hujan bulanan.
- Ringkasan tutupan lahan dan LST dihitung berdasarkan luas (atribut Shape_Area), bukan jumlah poligon.
- Semua GeoJSON di folder data sudah diubah ke WGS84 (EPSG:4326). File asli hasil ArcGIS/QGIS memakai koordinat UTM 49S (EPSG:32749) meskipun berlabel CRS84, sehingga tidak tampil benar di Leaflet. Geometri juga disederhanakan sedikit agar ukuran file lebih kecil.
- Atribut yang tidak dipakai WebGIS dibuang dari GeoJSON.
