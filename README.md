
<p align="center">
  <a href="https://www.laststicker.ru/">
    <img src="https://www.laststicker.ru/i/ls-logo-hd.png" alt="LastSticker" width="230">
  </a>
</p>

<h1 align="center">LS-PRO-exchanger</h1>

<p align="center">Помощник для подбора обменов на LastSticker</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-2ea44f" alt="MIT License">
  <img src="https://img.shields.io/badge/platform-LastSticker-1877c9" alt="LastSticker">
  <img src="https://img.shields.io/badge/type-browser%20extension-555" alt="Browser extension">
</p>

LS-PRO-exchanger дополняет страницу возможного обмена: показывает рейтинг карточек, помогает собрать обе стороны предложения и подготавливает текст для диалога.

## Установка

1. Скачайте или клонируйте репозиторий.
2. Для Chromium-браузеров откройте страницу расширений, включите режим разработчика и загрузите папку проекта, содержащую `manifest.json`, через «Загрузить распакованное расширение».
3. Для Firefox используйте временную установку через `about:debugging`; для Яндекс.Браузера сначала упакуйте расширение в CRX3 и установите его через `browser://tune`.
4. Обновите страницу обмена на LastSticker.

| Браузер | Официальная инструкция | Страница расширений / режим разработчика |
|---|---|---|
| <img src="https://cdn.simpleicons.org/googlechrome" alt="Chrome" width="18"> [Google Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=en) | Hello World | [`chrome://extensions`](chrome://extensions) |
| <img src="https://browser.yandex.ru/favicon.ico" alt="Яндекс.Браузер" width="18"> [Яндекс.Браузер](https://browser.yandex.com/help/en/personalization/extension) | Установка расширений | [`browser://extensions`](browser://extensions) — управление; [`browser://tune`](browser://tune) — установка CRX3; непроверенные источники могут быть отключены браузером |
| <img src="https://upload.wikimedia.org/wikipedia/commons/9/98/Microsoft_Edge_logo_%282019%29.svg" alt="Edge" width="18"> [Microsoft Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading) | Sideloading | [`edge://extensions`](edge://extensions) |
| <img src="https://cdn.simpleicons.org/firefoxbrowser" alt="Firefox" width="18"> [Firefox](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/) | Временная установка | `about:debugging#/runtime/this-firefox` → Load Temporary Add-on; удаляется после перезапуска |
| <img src="https://cdn.simpleicons.org/opera" alt="Opera" width="18"> [Opera](https://help.opera.com/en/extensions/testing/) | Testing extensions | [`opera://extensions`](opera://extensions) |
| <img src="https://cdn.simpleicons.org/brave" alt="Brave" width="18"> [Brave](https://brave.com/learn/using-chrome-extensions-in-brave/) | Chrome extensions in Brave | [`brave://extensions`](brave://extensions) |
| <img src="https://cdn.simpleicons.org/vivaldi" alt="Vivaldi" width="18"> [Vivaldi](https://help.vivaldi.com/desktop/appearance-customization/extensions/) | Установка расширений | [`vivaldi://extensions`](vivaldi://extensions) |

Safari поддерживает экспериментальную временную установку в macOS: Safari → Settings → Developer → Add Temporary Extension. Этот вариант не проверен в проекте и действует временно; для постоянного использования нужна упаковка через Xcode и Apple Web Extension Packager. См. [официальную инструкцию Apple по тестированию](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension) и [упаковке](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari).

## Использование

Нажимайте карточки в списках возможного обмена, чтобы добавить их в нижнюю таблицу. Карточки сгруппированы по коллекциям и типу, например Foil или Metal. Кнопка «Подготовить сообщение» вставляет черновик в поле диалога; отправить его можно вручную.

<p align="center">
  <a href="https://www.laststicker.ru/">LastSticker</a>
  ·
  <a href="https://github.com/das1204/LS-PRO-exchanger">Исходный код</a>
</p>
