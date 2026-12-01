// =====================================================
//  TEMPAT MENAMBAH LAGU  (hanya file ini yang kamu edit)
// =====================================================
// Cara tambah lagu:
// 1. Taruh file mp3 di folder  music/      contoh: music/senja-di-priangan.mp3
// 2. Taruh gambar cover di folder covers/  contoh: covers/senja.jpg
// 3. Tambahkan satu blok { ... } baru di daftar SONGS di bawah ini.
//    - Jangan lupa tanda koma (,) di akhir tiap blok.
//    - Nama file jangan pakai spasi (pakai tanda -).
//    - Kalau genre-nya baru, grup baru otomatis muncul di menu.
//    - Kalau cover dikosongkan, otomatis jadi warna gradasi.

const SONGS = [
  { title: "Birds Call Your Name", artist: "Nicolle Rossi", genre: "Pop",
    file: "music/Birds-Call-Your-Name.mp3", cover: "covers/NicoleRossi.jpg", lyrics: `[Intro]
Ha-ah
Ha-ah

And we both have passed our first crush
Both have done the same mistakes
Everything has come to this
Wish you would feel the same

And I hope and I pray and I sing and sing
And the birds call your name, you were in my dreams
Every time I see you smile, you gave me butterflies
And I hope and I pray and I sing and sing
And the birds call your name, you were in my dreams
Every time I see you smile, you gave me butterflies

And that's why I can't ever let you go out of my life
You don't know the feeling that I get, oh, no
If you're beside me, boy


[Chorus]
And I hope and I pray and I sing and sing
And the birds call your name, you were in my dreams
Every time I see you smile, you gave me butterflies
And I hope and I pray and I sing and sing
And the birds call your name, you were in my dreams
Every time I see you smile, you gave me butterflies

And that's why I can't ever let you go out of my life
You don't know the feeling that I get, oh, no
If you're beside me, boy

We passed our first crush
Both have done the same mistakes
Everything has come to this
Wish you would feel the same`
  },

  { title: "Hong-Kong (feat. 王菲季候風)", artist: "The Weeknd", genre: "Pop",
    file: "music/Hong-Kong-(feat.王菲季候風).mp3", cover: "covers/Theweeknd.jpg" },

  { title: "Dahlia", artist: "Denny Caknan", genre: "Koplo",
    file: "music/Dahlia.mp3", cover: "covers/dahlia-dennycaknan.jpg" },
    
  { title: "About You", artist: "The 1975", genre: "Santai",
    file: "music/About-You-1975.mp3", cover: "covers/the1975.jpg" },

    { title: "Iqro", artist: "Raim Laode", genre: "Santai",
    file: "music/Iqro.mp3", cover: "covers/Raimlaode.jpg" },

    { title: "The Cure", artist: "Olivia Rodrigo", genre: "Santai",
    file: "music/OliviaRodrigo–thecure.mp3", cover: "covers/oliviarodrigo.jpg" },

    { title: "Bimbang", artist: "Melly Goeslaw", genre: "Santai",
    file: "music/Bimbang-MellyGoeslaw.mp3", cover: "covers/mellygoeslaw.jpg" },

    { title: "TItik Nadir(feat. Monita Tahalea)", artist: "Kahitna, Monita Tahalea", genre: "Santai",
    file: "music/KAHITNA-TitikNadir.mp3", cover: "covers/titiknadir.jpg" },

      { title: "Pelangi", artist: "HIVI!", genre: "Santai",
    file: "music/HIVI!-Pelangi.mp3", cover: "covers/hivi.jpg" },
    
  { title: "Sunset Di Tanah Anarki", artist: "Superman Is Dead", genre: "Pop",
    file: "music/Sunset-Di-Tanah-Anarki.mp3.mp3", cover: "covers/Supermanisdead.jpg", trending: false },

  { title: "Wanita Masih Banyak", artist: "Stand Here Alone", genre: "Pop",
    file: "music/Stand-Here-Alone-Wanita-Masih-Banyak.mp3", cover: "covers/standherealone.jpg", trending: false },

  { title: "Separuh Aku", artist: "Noah", genre: "Pop",
    file: "music/NOAH-Separuh Aku.mp3", cover: "covers/noah.jpg", trending: false },

  { title: "Komang", artist: "Raim Laode", genre: "Santai",
    file: "music/KOMANG-RAIMLAODE.mp3", cover: "covers/Raimlaode.jpg", trending: false },

  { title: "Tentang Aku Kau Dan Dia", artist: "Kangen Band", genre: "Santai",
    file: "music/Tentang Aku,Kau,danDia-KangenBandLirikLagu.mp3", cover: "covers/tentangakukaudandia.jpg", trending: false },

  // --- Lagu milik Artis Populer (trending: false agar tidak muncul di Lagu trending, tapi profil artisnya muncul) ---
  { title: "Zona Nyaman", artist: "Fourtwnty", genre: "Santai",
    file: "music/zona-nyaman.mp3", cover: "covers/Fourtwnty.jpg", trending: false },
  
  { title: "Evaluasi", artist: "Hindia", genre: "Santai",
    file: "music/evaluasi.mp3", cover: "covers/Hindia.jpg", trending: false },
  { title: "Serana", artist: "For Revenge", genre: "Pop",
    file: "music/serana.mp3", cover: "covers/Forrevenge.jpg", trending: false },
  { title: "Lowkey", artist: "NIKI", genre: "Pop",
    file: "music/lowkey.mp3", cover: "covers/NIKI.jpg", trending: false },
];

// Foto artis (opsional). Nama harus SAMA PERSIS dengan "artist" di atas.
const ARTIST_PHOTOS = {
  "Fourtwnty": "artists/Fourtwnty.jpg",
  "Raim Laode": "artists/Raimlaode.jpg",
  "Hindia": "artists/Hindia.jpg",
  "For Revenge": "artists/Forrevenge.jpg",
  "NIKI": "artists/NIKI.jpg",
};

// Daftar artis yang tampil khusus di bagian "Artis populer" Beranda:
const POPULAR_ARTISTS = [
  "Fourtwnty",
  "Raim Laode",
  "Hindia",
  "For Revenge",
  "NIKI",
];
