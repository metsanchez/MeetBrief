# ZoomInOut — Kurulum ve İlk Çalıştırma

Bu checklist, **v0.1.0** unsigned GitHub Release paketleri içindir (Windows + macOS). Code signing bu sürümde kapsam dışıdır.

## 1. İndirme

1. [Releases](https://github.com/metsanchez/zoominout/releases) sayfasından **v0.1.0** (veya ilgili `v*`) sürümünü açın.
2. Platformunuza uygun artifact’ı indirin:
   - **Windows:** `.msi` ve/veya `.exe` (NSIS) paketleri
   - **macOS:** `.dmg` ve/veya `.app` (`.tar.gz` bundle)

Release yoksa: Actions → **release** workflow → **Run workflow** (`workflow_dispatch`), veya `v0.1.0` tag push edin. Workflow yeşil olduktan sonra artifact linkleri Release sayfasında görünür.

## 2. Unsigned uyarı (önemli)

Paketler **imzasızdır**. İşletim sistemi engelleme gösterebilir; bu beklenen davranıştır.

### Windows

- SmartScreen / “Windows korumalı bilgisayarınızı korudu” uyarısı çıkabilir.
- **Ek bilgi** → **Yine de çalıştır** (veya benzeri) ile devam edin.
- Kurulumdan sonra Start menüsünden **ZoomInOut** açın.

### macOS

- Gatekeeper “geliştirici doğrulanamadı” / “hasarlı” uyarısı verebilir.
- Finder’da uygulamaya sağ tık → **Aç** → onaylayın; veya Sistem Ayarları → Gizlilik ve Güvenlik → yine de aç.
- Apple Silicon’da imzasız indirmelerde ek Gatekeeper adımı gerekebilir.

## 3. İlk çalıştırma

1. Uygulamayı açın.
2. **Ayarlar** ekranına gidin.
3. Kayıt modunu ve (isteğe bağlı) varsayılan toplantı tipini seçin.
4. AI sağlayıcı + API key yapılandırın (aşağıda).
5. Bağlantıyı **Test** edin; kayıtlıysa **Kaydet**.
6. İlk kayıt / not akışını deneyin.

## 4. API key / provider

Ayarlar → **Sağlayıcı** bölümü:

| Adım | Ne yapılacak |
|------|----------------|
| Sağlayıcı | OpenAI (varsayılan), Anthropic, Gemini, Azure OpenAI, OpenRouter veya Custom OpenAI-compatible |
| API Key | Seçilen sağlayıcının anahtarı (zorunlu) |
| Model / endpoint | Preset’e göre model adı; Azure ve Custom için base URL / api-version |
| Test | “Bağlantıyı test et” ile doğrulayın, sonra kaydedin |

Anahtarlar yalnızca yerel ayarlarda tutulur; bu checklist anahtar istemez ve paylaşmaz.

## 5. Obsidian (opsiyonel)

Obsidian entegrasyonu zorunlu değildir.

1. Obsidian yüklü ve en az bir vault açık/bilinen olmalı.
2. Ayarlar → **Obsidian Entegrasyonu**:
   - macOS’ta vault otomatik algılanabilir (`~/Library/Application Support/obsidian/obsidian.json`).
   - Windows’ta otomatik liste boş kalabilir; vault yolunu manuel seçin / girin (Windows path iyileştirmesi ayrı iş).
3. Vault seçmezseniz veya boş bırakırsanız Obsidian’a gönderim kapalıdır; uygulama yine çalışır.

## 6. Hızlı doğrulama

- [ ] Win veya Mac artifact indirildi ve kuruldu
- [ ] Unsigned uyarı aşıldı, uygulama açıldı
- [ ] Provider + API key kaydedildi, bağlantı testi OK
- [ ] (Opsiyonel) Obsidian vault bağlandı veya bilinçli olarak kapalı bırakıldı
- [ ] Kısa bir kayıt / not denemesi başarılı

## 7. Release’i tetikleme (geliştirici)

```bash
# Tag ile
git tag v0.1.0
git push origin v0.1.0

# veya Actions UI: workflow_dispatch → release
```

Matrix: `windows-latest` + `macos-latest` · `tauri-apps/tauri-action` · imzasız.
