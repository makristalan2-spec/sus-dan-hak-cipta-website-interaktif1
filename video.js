"use strict";

(function () {
  // Checkpoint kuis setiap 1 menit (60, 120, 180, 240 detik)
  const CHECKPOINT_INTERVAL = 60;
  const CHECKPOINTS = [60, 120, 180, 240];

  // Kecepatan dasar muncul tiap kata (ms)
  const WORD_DELAY_MS = 320;

  const videoQuizzes = {
    60: {
      label: "MENIT 01:00",
      question: "Apa fungsi utama metode System Usability Scale (SUS)?",
      options: [
        "Mengukur kecepatan server database",
        "Mengukur tingkat kemudahan penggunaan aplikasi berdasarkan penilaian pengguna",
        "Mendaftarkan hak cipta secara otomatis",
        "Mengompres ukuran file video MP4"
      ],
      correctIndex: 1
    },
    120: {
      label: "MENIT 02:00",
      question: "Bagaimana cara menghitung kontribusi skor pada pertanyaan genap di SUS?",
      options: [
        "Jawaban dikurangi 1",
        "Jawaban dikalikan 2,5",
        "5 dikurangi skor jawaban",
        "Jawaban ditambah 5"
      ],
      correctIndex: 2
    },
    180: {
      label: "MENIT 03:00",
      question: "Apa yang perlu diperhatikan terkait hak cipta dan lisensi Creative Commons saat memakai aset?",
      options: [
        "Semua karya di internet bebas dipakai tanpa syarat",
        "Periksa izin/lisensi dan cantumkan pencipta atau sumber sesuai ketentuan",
        "Lisensi CC selalu melarang penggunaan edukasi",
        "Hak cipta hanya berlaku untuk teks saja"
      ],
      correctIndex: 1
    },
    240: {
      label: "MENIT 04:00",
      question: "Berapa jumlah pernyataan pada kuesioner SUS dan rentang skor akhirnya?",
      options: [
        "5 pernyataan dengan skor 0–50",
        "8 pernyataan dengan skor 1–10",
        "10 pernyataan dengan skor 0–100",
        "12 pernyataan dengan skor 0–200"
      ],
      correctIndex: 2
    }
  };

  const liveNotes = [
    {
      start: 0,
      end: 21,
      topic: "PEMBUKAAN",
      text: "Halo teman-teman, selamat datang di video pembelajaran mata kuliah multimedia."
    },
    {
      start: 21,
      end: 31,
      topic: "TOPIK · SUS & AKSESIBILITAS",
      text: "Pada kesempatan kali ini kita akan membahas tentang System Usability Scale dan aksesibilitas."
    },
    {
      start: 31,
      end: 50,
      topic: "PERKENALAN TIM",
      text: "Perkenalan anggota tim: Jerry Asmawi Cipta Riyandi (NIM 24155033), anggota NIM 24155060, dan Ati (NIM 241555034)."
    },
    {
      start: 50,
      end: 75,
      topic: "PENGERTIAN SUS",
      text: "Pengertian SUS: metode yang digunakan untuk mengukur tingkat kemudahan penggunaan suatu aplikasi berdasarkan penilaian pengguna."
    },
    {
      start: 75,
      end: 95,
      topic: "MANFAAT SUS",
      text: "Manfaat SUS: mengetahui apakah suatu aplikasi mudah digunakan, membantu mengevaluasi tampilan aplikasi, serta mengetahui pengalaman pengguna."
    },
    {
      start: 95,
      end: 115,
      topic: "10 PERTANYAAN SUS",
      text: "10 pertanyaan SUS: terdapat 10 pertanyaan yang harus dijawab pengguna dengan lima pilihan jawaban dari sangat tidak setuju sampai sangat setuju."
    },
    {
      start: 115,
      end: 141,
      topic: "PERHITUNGAN SUS",
      text: "Perhitungan SUS: pertanyaan ganjil dikurangi 1, pertanyaan genap dihitung dengan 5 dikurangi skor jawaban, lalu seluruh nilai dijumlahkan dan dikali 2,5."
    },
    {
      start: 141,
      end: 157,
      topic: "HAK CIPTA",
      text: "Pengertian hak cipta: hak eksklusif pencipta atas karya yang dihasilkan, contohnya gambar, musik, video, animasi, dan desain grafis."
    },
    {
      start: 157,
      end: 180,
      topic: "CREATIVE COMMONS",
      text: "Creative Commons: jenis lisensi yang memberikan izin penggunaan karya dengan syarat tertentu, misalnya mencantumkan nama pencipta atau larangan komersial."
    },
    {
      start: 180,
      end: 202,
      topic: "PENERAPAN HAK CIPTA",
      text: "Penerapan hak cipta: perhatikan sumber gambar, musik, dan video, pastikan izin penggunaan sesuai, serta cantumkan sumber jika diwajibkan."
    },
    {
      start: 202,
      end: 246,
      topic: "PENUTUP",
      text: "Penutup: semoga materi mengenai lisensi dan hak cipta bermanfaat serta menambah pemahaman pentingnya menghargai karya orang lain. Terima kasih."
    }
  ];

  const passedCheckpoints = new Set();
  let activeCheckpoint = null;
  let videoInitialized = false;

  let activeSegmentKey = "";
  let wordTimer = null;
  let currentWords = [];
  let currentWordIndex = 0;

  const $ = id => document.getElementById(id);
  const safe = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

  function formatTime(sec) {
    if (!isFinite(sec) || isNaN(sec)) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function clearWordTimer() {
    if (wordTimer !== null) {
      clearTimeout(wordTimer);
      wordTimer = null;
    }
  }

  function applyPatternBackground() {
    const wrap = $("videoWrap");
    if (!wrap) return;
    wrap.style.padding = "18px";
    wrap.style.borderRadius = "18px";
    wrap.style.backgroundColor = "#0b2347";
    wrap.style.backgroundImage = [
      "radial-gradient(circle at 12% 18%, rgba(240,201,90,0.28) 0%, transparent 36%)",
      "radial-gradient(circle at 88% 82%, rgba(56,189,248,0.26) 0%, transparent 40%)",
      "repeating-linear-gradient(45deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 2px, transparent 2px, transparent 14px)",
      "repeating-linear-gradient(-45deg, rgba(240,201,90,0.055) 0px, rgba(240,201,90,0.055) 2px, transparent 2px, transparent 14px)"
    ].join(", ");
    wrap.style.border = "2px solid rgba(240,201,90,0.45)";
  }

  function ensureTopicBadge() {
    const wrap = $("videoWrap");
    if (!wrap || $("videoTopicBadge")) return;
    const badge = document.createElement("div");
    badge.id = "videoTopicBadge";
    badge.textContent = liveNotes[0] ? liveNotes[0].topic : "MATERI · SUS & HAK CIPTA";
    badge.style.cssText = [
      "position:absolute",
      "top:10px",
      "right:16px",
      "z-index:12",
      "font-size:10.5px",
      "font-weight:800",
      "letter-spacing:1px",
      "color:#f7df8b",
      "background:rgba(8,22,46,0.84)",
      "border:1px solid rgba(240,201,90,0.42)",
      "padding:3px 10px",
      "border-radius:99px",
      "pointer-events:none"
    ].join(";");
    wrap.appendChild(badge);
  }

  function ensureExplanationBox() {
    if ($("liveExplanationBox")) return;
    const info = document.querySelector(".video-info");
    if (!info) return;

    const box = document.createElement("div");
    box.id = "liveExplanationBox";
    box.className = "notice";
    box.style.marginTop = "14px";
    box.innerHTML = '<b>Teks Penjelasan:</b> <span id="liveExplanationText"></span>';
    info.insertAdjacentElement("afterend", box);
  }

  function renderSpokenWords(videoEl) {
    const span = $("liveExplanationText");
    const overlay = $("videoSubtitleOverlay");
    const quizOpen = $("quizOverlay") && $("quizOverlay").classList.contains("show");
    const isPlaying = Boolean(videoEl && !videoEl.paused && !videoEl.ended);

    const visibleText = currentWords.slice(0, currentWordIndex + 1).join(" ");

    if (span) {
      span.textContent = visibleText || (liveNotes[0] ? liveNotes[0].text.split(/\s+/)[0] : "");
    }

    if (overlay) {
      if (visibleText && !quizOpen && isPlaying) {
        overlay.textContent = visibleText;
        overlay.classList.add("show");
      } else {
        overlay.classList.remove("show");
      }
    }

    if (!quizOpen && isPlaying && currentWordIndex < currentWords.length - 1) {
      const seg = liveNotes.find(n => (n.start + "-" + n.end) === activeSegmentKey);
      const segDurationMs = seg ? Math.max(1200, (seg.end - seg.start) * 850) : currentWords.length * WORD_DELAY_MS;
      const stepDelay = Math.max(160, Math.min(WORD_DELAY_MS, Math.floor(segDurationMs / Math.max(currentWords.length, 1))));

      wordTimer = setTimeout(function () {
        currentWordIndex++;
        renderSpokenWords(videoEl);
      }, stepDelay);
    }
  }

  function updateExplanation(sec, videoEl) {
    applyPatternBackground();
    ensureTopicBadge();
    ensureExplanationBox();

    const quizOpen = $("quizOverlay") && $("quizOverlay").classList.contains("show");
    const item = liveNotes.find(n => sec >= n.start && sec < n.end) || liveNotes[0];
    if (!item) return;

    const badge = $("videoTopicBadge");
    if (badge && item.topic) {
      badge.textContent = item.topic;
    }

    const key = item.start + "-" + item.end;
    const isPlaying = Boolean(videoEl && !videoEl.paused && !videoEl.ended);

    if (key !== activeSegmentKey) {
      clearWordTimer();
      activeSegmentKey = key;
      currentWords = item.text.trim().split(/\s+/);

      if (!isPlaying && sec <= 0.1) {
        currentWordIndex = 0;
      } else {
        const segSpan = Math.max(0.5, item.end - item.start);
        const ratio = Math.max(0, Math.min(1, (sec - item.start) / segSpan));
        currentWordIndex = Math.min(
          currentWords.length - 1,
          Math.max(0, Math.floor(ratio * currentWords.length))
        );
      }
      renderSpokenWords(videoEl);
    } else if (!quizOpen && isPlaying && wordTimer === null && currentWordIndex < currentWords.length - 1) {
      renderSpokenWords(videoEl);
    } else if (quizOpen || !isPlaying) {
      clearWordTimer();
      if ($("videoSubtitleOverlay")) $("videoSubtitleOverlay").classList.remove("show");
    }
  }

  function getDueCheckpoint(sec) {
    for (const cp of CHECKPOINTS) {
      if (sec >= cp && !passedCheckpoints.has(cp)) {
        return cp;
      }
    }
    return null;
  }

  function renderQuiz(cp) {
    const quiz = videoQuizzes[cp] || {
      label: "CHECKPOINT · " + formatTime(cp),
      question: "Pertanyaan checkpoint pada " + formatTime(cp) + ": Pilih jawaban yang tepat.",
      options: ["Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D"],
      correctIndex: 0
    };

    const eyebrow = document.querySelector(".quiz-eyebrow");
    const q = $("quizQuestion");
    const opts = $("quizOptions");
    const fb = $("quizFeedback");

    if (eyebrow) eyebrow.textContent = "CHECKPOINT · " + (quiz.label || formatTime(cp));
    if (q) q.textContent = quiz.question;
    if (opts) {
      opts.innerHTML = quiz.options
        .map((opt, i) => '<label><input type="radio" name="quiz-opt" value="' + i + '"> <span>' + safe(opt) + "</span></label>")
        .join("");
    }
    if (fb) {
      fb.className = "quiz-feedback";
      fb.textContent = "";
    }
    if ($("quizReset")) $("quizReset").disabled = false;
    if ($("quizSubmit")) $("quizSubmit").disabled = false;
  }

  function showQuiz(cp) {
    const v = $("interactiveVideo");
    if (!v) return;
    clearWordTimer();
    activeCheckpoint = cp;
    v.pause();
    if ($("videoSubtitleOverlay")) $("videoSubtitleOverlay").classList.remove("show");
    renderQuiz(cp);
    if ($("quizOverlay")) $("quizOverlay").classList.add("show");
  }

  function hideQuiz() {
    activeCheckpoint = null;
    if ($("quizOverlay")) $("quizOverlay").classList.remove("show");
    const v = $("interactiveVideo");
    if (v) {
      activeSegmentKey = "";
      updateExplanation(v.currentTime, v);
    }
  }

  window.pauseVideoIfPlaying = function () {
    clearWordTimer();
    const v = $("interactiveVideo");
    if (v && !v.paused) v.pause();
    if ($("videoSubtitleOverlay")) $("videoSubtitleOverlay").classList.remove("show");
  };

  window.initVideoPage = function () {
    applyPatternBackground();
    ensureTopicBadge();
    ensureExplanationBox();

    const marker = document.querySelector(".checkpoint-marker");
    if (marker) marker.textContent = "🎯 Kuis tiap " + CHECKPOINT_INTERVAL + " detik (01:00, 02:00, 03:00, 04:00)";

    const v = $("interactiveVideo");
    if (!v) return;

    updateExplanation(v.currentTime || 0, v);

    if (videoInitialized) return;
    videoInitialized = true;

    v.addEventListener("loadedmetadata", function () {
      if ($("videoTime")) $("videoTime").textContent = formatTime(0) + " / " + formatTime(v.duration);
      updateExplanation(v.currentTime || 0, v);
    });

    v.addEventListener("timeupdate", function () {
      const dur = v.duration;
      const pct = dur ? Math.min(100, (v.currentTime / dur) * 100) : 0;
      if ($("videoProgressBar")) $("videoProgressBar").style.width = pct + "%";
      if ($("videoTime")) $("videoTime").textContent = formatTime(v.currentTime) + " / " + formatTime(dur);
      updateExplanation(v.currentTime, v);

      const due = getDueCheckpoint(v.currentTime);
      if (due !== null && !$("quizOverlay").classList.contains("show")) {
        showQuiz(due);
      }
    });

    v.addEventListener("seeking", function () {
      clearWordTimer();
      activeSegmentKey = "";
      const due = getDueCheckpoint(v.currentTime);
      if (due !== null) {
        v.currentTime = Math.max(0, due - 1.5);
        if (v.paused && !$("quizOverlay").classList.contains("show")) {
          showQuiz(due);
        }
      } else {
        updateExplanation(v.currentTime, v);
      }
    });

    v.addEventListener("play", function () {
      const due = getDueCheckpoint(v.currentTime);
      if (due !== null) {
        showQuiz(due);
      } else if (currentWordIndex === 0 && activeSegmentKey) {
        renderSpokenWords(v);
      } else {
        updateExplanation(v.currentTime, v);
      }
    });

    v.addEventListener("pause", function () {
      clearWordTimer();
      if ($("videoSubtitleOverlay")) $("videoSubtitleOverlay").classList.remove("show");
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && $("quizOverlay") && $("quizOverlay").classList.contains("show")) {
        e.preventDefault();
      }
    });

    if ($("quizSubmit")) {
      $("quizSubmit").addEventListener("click", function () {
        const sel = document.querySelector('input[name="quiz-opt"]:checked');
        const fb = $("quizFeedback");
        if (!fb) return;

        if (!sel) {
          fb.className = "quiz-feedback bad";
          fb.textContent = "⚠ Pilih salah satu jawaban terlebih dahulu.";
          return;
        }

        const cp = activeCheckpoint ?? getDueCheckpoint(v.currentTime);
        const quiz = videoQuizzes[cp] || { correctIndex: 0 };
        const val = Number(sel.value);

        if (val === quiz.correctIndex) {
          fb.className = "quiz-feedback good";
          fb.textContent = "✔ Jawaban benar! Video akan dilanjutkan.";
          if (cp !== null) passedCheckpoints.add(cp);
          $("quizSubmit").disabled = true;
          $("quizReset").disabled = true;
          setTimeout(function () {
            hideQuiz();
            v.play().catch(function () {});
          }, 900);
        } else {
          fb.className = "quiz-feedback bad";
          fb.textContent = "✘ Jawaban salah. Silakan pilih ulang sampai benar.";
          document.querySelectorAll('input[name="quiz-opt"]').forEach(r => { r.checked = false; });
        }
      });
    }

    if ($("quizReset")) {
      $("quizReset").addEventListener("click", function () {
        document.querySelectorAll('input[name="quiz-opt"]').forEach(r => { r.checked = false; });
        const fb = $("quizFeedback");
        if (fb) {
          fb.className = "quiz-feedback";
          fb.textContent = "";
        }
      });
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    applyPatternBackground();
    ensureTopicBadge();
    ensureExplanationBox();
    const v = $("interactiveVideo");
    if (v) updateExplanation(0, v);
  });
})();