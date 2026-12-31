# Security Policy

## Reporting a Vulnerability

If you discover a security issue in PXL3D (such as `.pxl3d` archive parsing, XSS in metadata rendering, or worker safety), please report it privately via a GitHub Security Advisory rather than opening a public issue.

PXL3D processes all user images, audio, and projects locally in the browser and treats imported files and `.pxl3d` ZIP archives as untrusted input with size, entry-count, MIME, and path-traversal validation.
