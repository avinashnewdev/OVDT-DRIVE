# Third-party notices

OVDT-DRIVE uses the following third-party components. Their licenses remain applicable to those components; they do not change the license status of OVDT-DRIVE's own code.

| Component | Version | License | Use |
|---|---:|---|---|
| teleproto | 1.236.0 | MIT | Telegram MTProto client |
| Electron | 45.6.1 | MIT | Desktop runtime |
| electron-builder | 26.18.1 | MIT | Windows packaging tool |
| DokanNet | 2.3.0.3 | MIT | .NET filesystem binding |
| Dokany | 2.3.1.1000 | LGPL-3.0 for core library/driver; MIT for control program | Windows filesystem driver/runtime, installed separately |

License texts for teleproto and Dokan components are included in the `licenses/` directory. Electron and electron-builder carry their own license files in their distributed packages.

## Dokany distribution note

The current OVDT-DRIVE installer does **not** bundle Dokany's driver or installer. Users install the official Dokany 2.x runtime separately. Dokany identifies its user-mode library, driver, network library, FUSE library, and installer as LGPL-licensed; its control utility and samples are MIT-licensed.

If the Dokany runtime is bundled in a future OVDT release, the release must include the applicable LGPL source/replacement rights and notices. The .NET publish is deliberately not single-file so the DokanNet assembly remains a replaceable separate file.

Official project sources:
- [teleproto](https://github.com/sanyok12345/teleproto)
- [Electron](https://github.com/electron/electron)
- [electron-builder](https://github.com/electron-userland/electron-builder)
- [DokanNet](https://github.com/dokan-dev/dokan-dotnet)
- [Dokany](https://github.com/dokan-dev/dokany)
