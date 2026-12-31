# `.pxl3d` Project Format (v1)

A `.pxl3d` file is a standard ZIP archive containing:

```text
my-project.pxl3d
├── manifest.json         # Format ID, schema version, timestamps, asset flags
├── project.json          # Complete validated ProjectData (generation, appearance, physics, camera, effects, timeline)
├── animation/
│   └── timeline.json     # Standalone copy of animation timeline data
├── assets/
│   ├── source.<ext>      # Original uploaded source image (when included)
│   └── depth-map.png     # Optional custom grayscale depth map
└── thumbnails/
    └── preview.png       # Optional preview thumbnail
```

## Safety Checks

`unpackProjectArchive()` enforces:
- Maximum 64 entries per archive.
- Path traversal rejection (`..`, leading `/`, drive letters, backslashes, null bytes).
- Maximum 30 MB per entry and 80 MB total extracted size.
- Zod schema validation and forward migration via `migrateProjectData()`.
