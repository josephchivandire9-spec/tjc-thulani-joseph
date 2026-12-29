## Application rules
- Global hero images use canonical Storage references in the existing site_configuration metadata envelope, resolved through the services layer; this preserves portability and avoids temporary URLs.
- Admin AI launch actions link to the existing authenticated AI module and follow its registered minimum role; this preserves existing server-side tool authorization.
- Public images use the shared SafeImage component, which recovers when its source changes; this avoids broken-image icons without altering stored content.
