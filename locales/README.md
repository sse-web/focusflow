# Languages

Each language is one JSON file in this folder, named with its code: `en.json`, `hi.json`, `bn.json`, `ta.json`...
English and Hindi are built into the app. The others are downloaded when someone picks them.
To add a language, add its file here and one line to `LANGUAGE_NAMES` in `src/locales.ts`.

## How to add one
1. Copy `en.json` to a new file named with the language code, for example `mr.json` (Marathi) or `pt-BR.json`.
2. Set the name the language gives itself:
   ```json
   "_meta": { "name": "मराठी" }
   ```
3. Translate the values on the right. Never change the keys on the left.
4. Leave out any string you have not translated yet. The app shows the English text for it.
5. Commit and push. GitHub updates the download checksums, and the build checks the files.

To check on your own computer, run `python3 tests/plugins/test_contract.py`.

## Rules for the text
- Keep placeholders exactly as they are, for example `{n}` in `"{n} selected"` or `{m}` in the wind-down reminder.
- Keep the words in quotation marks that match the Android settings of the phone, if you know how that phone's menu is worded.
- Right-to-left languages (Arabic, Urdu) will show the text correctly, but the screens are not mirrored yet.

`en.json` is the source for all text and the fallback for anything missing.
