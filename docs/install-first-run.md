# MeetBrief — Kurulum ve İlk Çalıştırma

Bu checklist, **v0.2.0** imzasız (unsigned) GitHub Release paketleri içindir (Windows, macOS ve Linux). Code signing bu sürümde kapsam dışıdır.

## 1. İndirme

1. [Releases](https://github.com/metsanchez/MeetBrief/releases) sayfasından **v0.2.0** (veya ilgili `v*`) sürümünü açın.
2. Platformunuza uygun paketi indirin:
   - **Windows:** `.exe` (NSIS) ve/veya `.msi` kurulum paketi
   - **macOS:** `.dmg` paketi (Apple Silicon veya Intel)
   - **Linux:** `.AppImage`, `.deb` veya `.rpm` paketi

Release yoksa: Actions -> **release** workflow -> **Run workflow** (`workflow_dispatch`), veya `v0.2.0` etiketi push edin. Workflow yeşil olduktan sonra paket linkleri Releases sayfasında görünür.

## 2. İmzasız paket uyarısı (önemli)

v0.2 beta paketleri **imzasızdır**. İşletim sistemi ilk açılışta güvenlik uyarısı gösterebilir; bu beklenen davranıştır.

### Windows (SmartScreen)

- SmartScreen / "Windows bilgisayarınızı korudu" uyarısı çıkabilir.
- **Ek bilgi** -> **Yine de çalıştır** seçeneği ile devam edin.
- Kurulumdan sonra Başlat menüsünden **MeetBrief** uygulamasını açın.

### macOS (Gatekeeper)

- Gatekeeper "geliştirici doğrulanamadı" veya "hasarlı" uyarısı verebilir.
- Uygulamayı `/Applications` klasörüne taşıdıktan sonra Terminal'de karantina özniteliğini kaldırın:
  ```bash
  xattr -cr /Applications/MeetBrief.app
  ```
- Alternatif olarak **Sistem Ayarları -> Gizlilik ve Güvenlik -> Yine de Aç** adımını kullanabilirsiniz.

## 3. İlk çalıştırma ve ses yakalama notu

1. Uygulamayı açın (ilk açılışta **Hızlı Kurulum Sihirbazı** veya **Ayarlar** ekranı kullanılabilir).
2. Kayıt modunu ve varsayılan toplantı türünü seçin:
   - **Windows:** Sistem sesi (WASAPI loopback) + mikrofon çift kanallı olarak kutudan çıktığı gibi çalışır.
   - **macOS / Linux:** Doğrudan mikrofon kaydı yapılır; sistem sesini birlikte yakalamak için sanal bir loopback cihazı (macOS'ta **BlackHole**, Linux'ta **PipeWire / PulseAudio monitor**) seçebilirsiniz.
3. AI sağlayıcısını (bulut veya yerel) yapılandırıp **Bağlantıyı Test Et** ile doğrulayın ve **Kaydet**'e basın.
4. **Kayıt onayı:** KVKK, GDPR ve yerel yasalar gereği kayda başlamadan önce toplantı katılımcılarını bilgilendirin.

## 4. API sağlayıcıları ve yerel sunucular

**Ayarlar -> Yapay Zeka (API)** bölümü:

| Adım | Ne yapılacak |
| :--- | :--- |
| Bulut sağlayıcı (BYOK) | OpenAI (`gpt-4.1` / `gpt-4o`), Anthropic (`claude-sonnet-4-5`), Google Gemini (`gemini-2.5-flash`), OpenRouter, Groq, DeepSeek, Mistral, Together, xAI (`grok-3`), Azure OpenAI veya Custom |
| Yerel sağlayıcı (API anahtarı gerekmez) | **Yerel Sunucuları Tara** ile çalışan Ollama, LM Studio, llama.cpp, Jan veya Yerel Whisper sunucularını otomatik keşfedin |
| Ayrık transkripsiyon (STT) | İsterseniz not üretimi (Chat) ve transkripsiyon (STT) için farklı sağlayıcılar eşleştirin (örn. `Ollama + Yerel Whisper` veya `OpenRouter + Groq`) |
| Canlı model listesi | Sağlayıcıdan güncel model listesini doğrudan çekip seçin |
| Test | "Bağlantıyı Test Et" ile doğrulayın ve kaydedin |

## 5. Obsidian (opsiyonel)

Obsidian entegrasyonu zorunlu değildir.

1. Obsidian yüklü ve en az bir vault klasörünüz hazır olmalıdır.
2. **Ayarlar -> Depolama ve Obsidian** bölümünden vault yolunu seçin.
3. Vault yolu boş bırakılırsa Obsidian'a kopyalama kapalı kalır; notlar `~/.meetbrief/notes/` altında düz Markdown olarak saklanmaya devam eder.

## 6. Hızlı doğrulama

- [ ] Windows, macOS veya Linux paketi indirildi ve kuruldu
- [ ] İmzasız paket uyarısı (SmartScreen / Gatekeeper `xattr -cr`) aşıldı, uygulama açıldı
- [ ] Bulut veya yerel sağlayıcı kaydedildi, bağlantı testi geçti
- [ ] (Opsiyonel) Obsidian vault bağlandı veya bilinçli olarak kapalı bırakıldı
- [ ] Kısa bir kayıt / not denemesi başarılı ve geçici ses dosyaları silindi

## 7. Release tetikleme (geliştirici)

```bash
# Tag ile
git tag v0.2.0
git push origin v0.2.0

# veya Actions UI: workflow_dispatch -> release
```

Matrix: `windows-latest`, `macos-latest` (`aarch64-apple-darwin` + `x86_64-apple-darwin`), `ubuntu-22.04` · `tauri-apps/tauri-action` · imzasız beta.
