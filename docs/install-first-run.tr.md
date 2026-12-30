# MeetBrief — Kurulum ve İlk Çalıştırma

🌐 [English](./install-first-run.md) · **Türkçe**

Bu kontrol listesi, Windows, macOS (Apple Silicon ve Intel) ve Linux için imzasız GitHub Release paketleri içindir. Bu kaynak ağacı **v0.4.0**. Şu an yayımlanmış en yeni sürüm **v0.2.2**; Apple Silicon, Intel Mac, Windows ve Linux paketleri o sürümde de var.

## 1. İndirme

1. [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases) sayfasından en güncel `v*` sürümünü açın.
2. Sisteminize uygun paketi indirin:
   - **Windows (x64):** `.exe` (NSIS) veya `.msi`
   - **macOS (Apple Silicon):** `aarch64.dmg`
   - **macOS (Intel):** `x64.dmg`
   - **Linux (x64):** `.AppImage`, `.deb` veya `.rpm`

## 2. İlk Açılış Güvenlik Uyarısı (İmzasız Beta)

Yayımlanmış beta paketleri ve yerelde derlenen v0.4.0 paketleri imzasız olduğu için işletim sistemi ilk açılışta onay isteyebilir; bu beklenen davranıştır:

### Windows (SmartScreen)

- SmartScreen "Windows bilgisayarınızı korudu" uyarısı gösterirse **Ek bilgi** -> **Yine de çalıştır** seçeneğine tıklayın.
- Kurulum sonrası Başlat menüsünden **MeetBrief** uygulamasını açın.

### macOS (Gatekeeper — Apple Silicon ve Intel)

- Gatekeeper geliştirici doğrulanamadı veya uygulama açılamıyor uyarısı verebilir.
- **MeetBrief.app** dosyasını `/Applications` klasörüne taşıdıktan sonra Terminal'de karantina işaretini kaldırın:
  ```bash
  xattr -cr /Applications/MeetBrief.app
  ```
- Alternatif olarak **Sistem Ayarları -> Gizlilik ve Güvenlik -> Yine de Aç** adımını kullanabilirsiniz.

### Linux

- `.AppImage` için çalıştırma izni verip (`chmod +x MeetBrief_*.AppImage`) başlatın.
- Debian/Ubuntu (`.deb`) için `sudo apt install ./MeetBrief_*.deb` komutunu kullanın.
- Fedora/RHEL (`.rpm`) için `sudo dnf install ./MeetBrief_*.rpm` komutunu kullanın.

## 3. İlk Çalıştırma ve Ses Yakalama

1. **MeetBrief**'i açın ve sol menü altından veya **Ayarlar -> Görünüm & Kısayollar** bölümünden arayüz dilini (**EN / TR**) seçin.
2. Kayıt ekranından veya **Ayarlar -> Dil & Şablonlar** bölümünden kayıt modunu ve varsayılan toplantı şablonunu belirleyin:
   - **Windows:** Yerel sistem sesi (WASAPI loopback) + mikrofon çift kanallı kaydı kutudan çıktığı gibi çalışır.
   - **macOS / Linux:** Doğrudan mikrofon kaydı hazırdır; sistem sesini birlikte yakalamak için sanal bir loopback cihazı (macOS'ta **BlackHole**, Linux'ta **PipeWire / PulseAudio monitor**) kullanabilirsiniz.
3. **Kurulum Sihirbazı** veya **Ayarlar -> Yapay Zeka (API)** ekranından bulut ya da yerel sağlayıcınızı ayarlayın, **Bağlantıyı test et** ile doğrulayıp kaydedin.
4. **Kayıt onayı:** KVKK, GDPR ve yerel yasalar gereği kayda başlamadan önce toplantı katılımcılarına bilgi verin.

## 4. Yapay Zeka Sağlayıcıları ve Yerel Keşif

**Ayarlar -> Yapay Zeka (API)** bölümü:

| Adım | Ne yapılacak |
| :--- | :--- |
| Bulut sağlayıcı (BYOK) | **21 yerleşik sağlayıcı** arasından OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, DeepSeek, Mistral (Voxtral STT destekli), ElevenLabs (Scribe), Deepgram (Nova-3), AssemblyAI (Universal), Fireworks AI (Whisper + LLM), Together, xAI, Azure OpenAI veya Custom seçin. Ardından modelleri getirip hesabınızda duran listeden birini seçin. |
| Tek Tıkla Yerel Whisper | Ayarlar içindeki **Tek Tıkla Yerel Whisper Kurulumu** kartıyla CPU, RAM, GPU/VRAM, disk ve Python ortamınızı taratın; donanımınıza önerilen çevrimdışı Whisper modelini (`tiny` - `large-v3`) terminal komutu yazmadan tek tıkla kurup indirin, başlatın ve otomatik kaydedin. |
| Yerel / çevrimdışı sunucular | **Yerel Sunucuları Tara** ile çalışan Ollama, LM Studio, llama.cpp, Jan veya Yerel Whisper sunucularını CORS sorunu olmadan bulun. Yerel sağlayıcılarda model alanı boş gelir; o sunucuda kurulu olan modellerden birini seçin. |
| Ayrık Chat ve STT | İsterseniz not üretimi ve transkripsiyon için farklı sağlayıcı eşleştirin (örneğin Ollama + Yerel Whisper veya OpenRouter + Groq). |
| Canlı model seçici | **Modelleri Getir** ile seçili sağlayıcının güncel listesini çekin. Liste, o anda sunulan modellerdir; sabit bir isim listesi değildir. |
| Doğrulama | **Bağlantıyı test et** ile kontrol edip **Kaydet**'e basın. |

## 5. Obsidian Entegrasyonu (Opsiyonel)

1. Obsidian yüklü ve bir vault klasörünüz hazır olmalıdır.
2. **Ayarlar -> Depolama & Obsidian** bölümünden vault klasörünü seçin.
3. Boş bırakırsanız Obsidian kopyalama kapalı kalır; notlar her zaman `~/.meetbrief/notes/` altında düz Markdown olarak kaydedilir.

## 6. Hızlı Doğrulama Listesi

- [ ] Windows, macOS (Apple Silicon / Intel) veya Linux paketi indirildi ve kuruldu
- [ ] İmzasız SmartScreen / Gatekeeper (`xattr -cr`) ilk açılış adımı geçildi
- [ ] Bulut veya yerel sağlayıcı bağlandı ve **Bağlantıyı test et** başarılı oldu
- [ ] Kısa bir test kaydı alındı; Markdown not kaydedildi ve geçici WAV dosyaları silindi (`0 B` kaldı)

## 7. Sürüm Tetikleme (Geliştiriciler)

```bash
git tag v0.4.0
git push origin v0.4.0
```

Veya **Actions -> release -> Run workflow** (`workflow_dispatch`). Matrix hedefleri: `windows-latest`, `macos-latest` (sırayla `aarch64-apple-darwin` ve `x86_64-apple-darwin`) ve `ubuntu-22.04`.
