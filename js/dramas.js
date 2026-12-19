/**
 * Konfigurasi daftar drama dan urutan lagu (cue).
 * Untuk menambahkan Drama 1, Drama 3, atau drama lainnya nanti,
 * cukup isi array `cues` dan ubah `status` menjadi "ready".
 */
window.DRAMA_CONFIG = {
  defaultDramaId: "drama-1",
  dramas: [
    {
      id: "drama-1",
      label: "Drama 1",
      status: "ready",
      subtitle: "Tekan kartu sekali untuk memutar. Tekan lagi kartu yang sama untuk berhenti perlahan.",
      cues: [
        {
          id: "d1-1",
          order: 1,
          title: "Opening - Drama Sunda",
          category: "Pembuka",
          file: "Drama 1/Instrumen Sunda ModernSuling Sunda Kembang Gadung Instrumental.mp3",
          note: "Instrumen suling Sunda pembuka drama."
        },
        {
          id: "d1-2",
          order: 2,
          title: "Audio 2",
          category: "Backsound",
          file: "Drama 1/Audio 2 .mpeg",
          note: "Backsound urutan 2."
        },
        {
          id: "d1-3",
          order: 3,
          title: "Mbah Dukun",
          category: "Lagu",
          file: "Drama 1/Mbah DUkun.mpeg",
          note: "Audio adegan Mbah Dukun."
        },
        {
          id: "d1-4",
          order: 4,
          title: "Instrumen China",
          category: "Backsound",
          file: "Drama 1/china.mpeg",
          note: "Backsound instrumen China."
        },
        {
          id: "d1-5",
          order: 5,
          title: "Gamelan",
          category: "Backsound",
          file: "Drama 1/BACKSOUND GAMELAN #3 [TELU] (FIGHT FIRE).mp3",
          note: "Backsound gamelan."
        }
      ]
    },
    {
      id: "drama-2",
      label: "Drama 2",
      status: "ready",
      subtitle: "Tekan tombol Putar sesuai urutan adegan dari nomor 1 sampai 9.",
      cues: [
        {
          id: "d2-1",
          order: 1,
          title: "Opening",
          category: "Pembuka",
          file: "Opening Natal #1.mp3",
          note: "Musik pembuka awal drama."
        },
        {
          id: "d2-2",
          order: 2,
          title: "Holy Night",
          category: "Backsound",
          file: "O Holy Night - Joslin - Christmas.mp3",
          note: "Musik latar bagian pertama."
        },
        {
          id: "d2-3",
          order: 3,
          title: "Sound Effect Magic",
          category: "Efek Suara",
          file: "15 Magic Sound Effects.mp3",
          note: "Efek suara keajaiban."
        },
        {
          id: "d2-4",
          order: 4,
          title: "Holy Night (Bagian 2)",
          category: "Backsound",
          file: "O Holy Night - Joslin - Christmas.mp3",
          note: "Memakai file yang sama dengan urutan 2."
        },
        {
          id: "d2-5",
          order: 5,
          title: "Suara Bayi Lahir",
          category: "Efek Suara",
          file: "Baby Crying Sound Effect.mp3",
          note: "Efek suara tangisan bayi lahir."
        },
        {
          id: "d2-6",
          order: 6,
          title: "Hai Dunia Gembiralah",
          category: "Karaoke",
          file: "HAI DUNIA GEMBIRALAH [KARAOKE] LAGU ROHANI.mp3",
          note: "Musik karaoke lagu rohani."
        },
        {
          id: "d2-7",
          order: 7,
          title: "Anak Gembala",
          category: "Lagu",
          file: "Tasya anak gembala_audio.mp3",
          note: "Lagu adegan gembala."
        },
        {
          id: "d2-8",
          order: 8,
          title: "DJ Malaikat",
          category: "Lagu",
          file: "Malaikat - DJ Arabic Jedug Full Bass - Bass Glerr Mantap Cocok Buat Sound Hajatan.mp3",
          note: "Musik adegan malaikat."
        },
        {
          id: "d2-9",
          order: 9,
          title: "Karaoke Yesus Lahir",
          category: "Karaoke",
          file: "Karaoke - Yesus Lahir lagu anak sekolah Minggu.mp3",
          note: "Lagu penutup karaoke sekolah minggu."
        }
      ]
    },
    {
      id: "drama-3",
      label: "Drama 3",
      status: "coming_soon",
      subtitle: "Daftar urutan lagu untuk Drama 3 akan menyusul.",
      cues: []
    }
  ]
};
