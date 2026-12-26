You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

Staff web app for FrontBuddy (clinic receptionists, admins, owners). Backend rules, multi-tenancy and product scope: see the root `CLAUDE.md`.

## Stack
- Angular 22, standalone components + signals, Vitest (`@angular/build:unit-test`), Prettier
- **PrimeNG** for all UI components (tables, forms, dialogs, date pickers, upload, toasts). Don't hand-build a component PrimeNG already has
- **Tailwind** only for layout and spacing (grid, flex, gap, padding). Not for building components
- Colors, fonts and radii come from `docs/design/tokens.md` (repo root), set as the PrimeNG theme. No hardcoded hex colors or custom CSS for things the theme covers
- **Transloco** for i18n (uk, en). Every user-visible string is a translation key; never hardcode text, never hardcode Ukrainian as the only language
- `@microsoft/signalr` for live updates (booking inbox, *Needs human* flags)
- PrimeNG, Transloco are already installed. SignalR are not installed yet: install it when the first task needs them, don't swap in alternatives
- Icons: Lucide (@lucide/angular), not PrimeIcons

## Designs
- Screens are in `docs/design/` (screen map in `README.md`). Match them; don't invent layouts or styles

## Commands (run from `src/FrontBuddy.UI`)
- Dev server: `npm start` → http://localhost:4200. It proxies `/api` to the API at http://localhost:5028 (`proxy.conf.json`); call the API with relative `/api/...` URLs only
- Sign in (dev builds only): paste a `dotnet user-jwts` token (command in the root `CLAUDE.md`) into the "Development only" panel on `/sign-in`. Production builds have no dev sign-in: dev-only code lives in `*.dev.ts` files swapped in by `angular.json` `fileReplacements`, and dev texts in `public/i18n/dev/` (not shipped)
- Design review (dev builds only): `?preview=design` fills the shell with artboard sample data (`role`, `mode`, `conn` overrides); `?theme=dark` switches any page to dark
- Build: `npm run build`
- Test: `npm test -- --watch=false`
- Format check: `npx prettier --check src` (fix with `npx prettier --write src`)
- New code: `ng generate component|service|guard ...`

## App rules
- Never send a tenant ID in a request body or query string; the API resolves the tenant from the selected membership
- Show or hide actions by role (Owner, Administrator, Receptionist, Viewer) per the permission matrix in `docs/product.md`, but the API is the real check
- Don't log or persist patient data (names, phones, message text) in the browser: no `console.log` of it, no localStorage
- Sign-in goes through `AuthProvider` (`core/auth`) only; the session, selected clinic and role come from `SessionService` (`core/session`). Browser storage holds only the token, clinic ids with the internal user id, and the UI language

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection

## Project structure

src/app/
  core/        # app-wide singletons: auth, HTTP interceptors, guards, tenant/membership state, SignalR connection, layout shell
  shared/      # reusable presentational components, pipes, directives — no business logic, no API calls
  features/    # one folder per business area, lazy-loaded
    bookings/        # booking-request inbox
      bookings.routes.ts
      pages/         # routed components
      components/    # feature-only components
      services/      # API calls for this feature
      models/
    conversations/   # list, detail, takeover
    knowledge/       # profile, hours, services, dentists, FAQ, policies, documents
    settings/        # Telegram, go-live, languages, retention
    staff/           # members and invites
  app.routes.ts      # only lazy loadChildren to features/*

## Structure rules
- Each feature is lazy-loaded via `loadChildren: () => import('./features/x/x.routes')`
- Features never import from other features; share via `shared/` or `core/`
- `shared/` never imports from `core/` or `features/`
- API calls live in feature `services/`, not in components
- Imports across top-level folders use path aliases: `@core/...`, `@shared/...`, `@env/...`, `@testing/...`. Relative imports (`./`, `../`) only within the same feature or folder

## Before finishing a UI task
1. `npm run build` passes with no errors or warnings
2. `npm test -- --watch=false` passes. New components with logic and new services get tests
3. `npx prettier --check src` is clean for files you touched
4. No hardcoded user-visible text (Transloco keys only) and no hardcoded colors
5. If you didn't run something, or it failed, say so