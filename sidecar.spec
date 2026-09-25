# -*- mode: python ; coding: utf-8 -*-
# Run from viberate/ project root:
#   pyinstaller sidecar.spec
#
# Output: sidecar/dist/viberate-sidecar/ (directory with viberate-sidecar.exe)
# electron-builder then copies this into resources/sidecar/

from PyInstaller.utils.hooks import collect_data_files

block_cipher = None

a = Analysis(
    ['sidecar/main.py'],
    pathex=['.'],          # project root — lets Python resolve 'sidecar.*' imports
    binaries=[],
    datas=collect_data_files('faster_whisper'),
    hiddenimports=[
        # uvicorn internals (not auto-discovered)
        'uvicorn.logging',
        'uvicorn.loops',
        'uvicorn.loops.auto',
        'uvicorn.loops.asyncio',
        'uvicorn.protocols',
        'uvicorn.protocols.http',
        'uvicorn.protocols.http.auto',
        'uvicorn.protocols.http.h11_impl',
        'uvicorn.protocols.websockets',
        'uvicorn.protocols.websockets.auto',
        'uvicorn.protocols.websockets.websockets_impl',
        'uvicorn.protocols.websockets.wsproto_impl',
        'uvicorn.lifespan',
        'uvicorn.lifespan.off',
        'uvicorn.lifespan.on',
        # fastapi / starlette
        'fastapi',
        'starlette',
        'anyio',
        'anyio._backends._asyncio',
        'h11',
        'multipart',
        # faster-whisper / ctranslate2
        'faster_whisper',
        'ctranslate2',
        'huggingface_hub',
        'huggingface_hub.utils._headers',
        'tokenizers',
        'numpy',
        # pywin32
        'win32api',
        'win32gui',
        'win32con',
        'win32clipboard',
        'pywintypes',
        # pyautogui
        'pyautogui',
        'PIL',
        'PIL.Image',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['tkinter', 'matplotlib', 'scipy', 'pandas'],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='viberate-sidecar',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,          # UPX can corrupt ctranslate2/onnx DLLs
    console=False,        # no console window in production
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=False,          # UPX can corrupt ctranslate2/onnx DLLs
    upx_exclude=[],
    name='viberate-sidecar',
)
