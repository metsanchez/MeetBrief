# MeetBrief — Kurulum ve İlk Çalıştırma

🌐 [English](./install-first-run.md) · **Türkçe**

Bu kontrol listesi, Windows, macOS (Apple Silicon ve Intel) ve Linux için **v0.2.1** imzasız GitHub Release paketleri içindir.

## 1. İndirme

1. [GitHub Releases](https://github.com/metsanchez/MeetBrief/releases) sayfasından **v0.2.1** (veya en güncel `v*`) sürümünü açın.
2. Sisteminize uygun paketi indirin:
   - **Windows (x64):** `.exe` (NSIS) veya `.msi`
   - **macOS (Apple Silicon):** `aarch64.dmg`
   - **macOS (Intel):** `x64.dmg`
   - **Linux (x64):** `.AppImage`, `.deb` veya `.rpm`

## 2. İlk Açılış Güvenlik Uyarısı (İmzasız Beta)

v0.2.1 beta paketleri imzasız olduğu için işletim sistemi ilk açılışta onay isteyebilir; bu beklenen davranıştır:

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

1. **MeetBrief**'i açın ve sol menü altından veya **Ayarlar -> Görünüm** bölümünden arayüz dilini (**EN / TR**) seçin.
2. Kayıt modunu ve varsayılan toplantı şablonunu belirleyin:
   - **Windows:** Yerel sistem sesi (WASAPI loopback) + mikrofon çift kanallı kaydı kutudan çıktığı gibi çalışır.
   - **macOS / Linux:** Doğrudan mikrofon kaydı hazırdır; sistem sesini birlikte yakalamak için sanal bir loopback cihazı (macOS'ta **BlackHole**, Linux'ta **PipeWire / PulseAudio monitor**) kullanabilirsiniz.
3. **Kurulum Sihirbazı** veya **Ayarlar -> Yapay Zeka (API)** ekranından bulut ya da yerel sağlayıcınızı ayarlayın, **Bağlantıyı Test Et** ile doğrulayıp kaydedin.
4. **Kayıt onayı:** KVKK, GDPR ve yerel yasalar gereği kayda başlamadan önce toplantı katılımcılarına bilgi verin.

## 4. Yapay Zeka Sağlayıcıları ve Yerel Keşif

**Ayarlar -> Yapay Zeka (API)** bölümü:

| Adım | Ne yapılacak |
| :--- | :--- |
| Bulut sağlayıcı (BYOK) | OpenAI (`gpt-6.2-sol` / `gpt-4o-transcribe`), Anthropic (`claude-sonnet-5-6`), Google Gemini (`gemini-3.8-flash`), OpenRouter (`anthropic/claude-sonnet-5-6`), Groq (`openai/gpt-oss-120b`, `whisper-large-v3-turbo`), DeepSeek (`deepseek-flash`), Mistral (`mistral-large-latest`), Together, xAI (`grok-4.7`), Azure OpenAI veya Custom seçin |
| Yerel / çevrimdışı sunucular | **Yerel Sunucuları Tara** ile çalışan Ollama (`qwen3.5:9b`), LM Studio, llama.cpp, Jan veya Yerel Whisper (`large-v3-turbo`) sunucularını CORS sorunu olmadan otomatik algılayın |
| Ayrık Chat ve STT | İsterseniz not üretimi ve transkripsiyon için farklı modeller eşleştirin (örn. `Ollama + Yerel Whisper` veya `OpenRouter + Groq`) |
| Canlı model seçici | **Modelleri Getir** düğmesiyle her seçili sağlayıcıdaki güncel modelleri doğrudan listeye çekin; eski varsayılanlara takılmazsınız |
| Doğrulama | **Bağlantıyı Test Et** ile kontrol edip **Kaydet**'e basın |

## 5. Obsidian Entegrasyonu (Opsiyonel)

1. Obsidian yüklü ve bir vault klasörünüz hazır olmalıdır.
2. **Ayarlar -> Depolama ve Obsidian** bölümünden vault klasörünü seçin.
3. Boş bırakırsanız Obsidian kopyalama kapalı kalır; notlar her zaman `~/.meetbrief/notes/` altında düz Markdown olarak kaydedilir.

## 6. Hızlı Doğrulama Listesi

- [ ] Windows, macOS (Apple Silicon / Intel) veya Linux paketi indirildi ve kuruldu
- [ ] İmzasız SmartScreen / Gatekeeper (`xattr -cr`) ilk açılış adımı geçildi
- [ ] Bulut veya yerel sağlayıcı bağlandı ve **Bağlantıyı Test Et** başarılı oldu
- [ ] Kısa bir test kaydı alındı; Markdown not kaydedildi ve geçici WAV dosyaları silindi (`0 B` kaldı)

## 7. Sürüm Tetikleme (Geliştiriciler)

```bash
git tag v0.2.1
git push origin v0.2.1
```

Veya **Actions -> release -> Run workflow** (`workflow_dispatch`). Matrix hedefleri: `windows-latest`, `macos-14` (`aarch64-apple-darwin`), `macos-15` (`x86_64-apple-darwin`) ve `ubuntu-22.04`.
