# Architectural Patterns

Patterns that appear across multiple files in this codebase.

---

## Feature Handler Pattern

Business logic is encapsulated in feature classes with a single `handle()` or `handleAsync()` method. This is the primary pattern for all operations.

**Interfaces:**
- `src/lib/common/features/feature-interface.ts` — `IFeature<TRequest, TResponse>`
- `src/lib/common/features/async-feature-interface.ts` — `IAsyncFeature<TRequest, TResponse>`
- `src/lib/common/features/empty-request.ts` — marker class for no-argument features

**Conventions:**
- Each feature lives in its own directory under `src/features/<domain>/<feature-name>/`
- The directory contains the feature class, a request class, and (if needed) a response class
- Sync features for pure computation; async for anything touching the database
- Dependencies are injected via constructor; the feature declares them with `static inject`

**Examples:**
- `src/features/gear/get-all-gear/get-all-gear-feature.ts`
- `src/features/npcs/get-all-npcs/get-all-npcs-feature.ts`
- `src/features/gear/filter-gear-list/filter-gear-list-feature.ts`

**Base classes** in `src/lib/common/features/` provide reusable logic for common operations:
- `FilterListFeature` — regex search across list items
- `SortListFeature` — field-based sorting with direction
- `SaveDbEntityFeature` — validation + persist pattern

---

## Repository + Unit of Work

All database access goes through a `UnitOfWork` which vends typed `IRepository<T>` instances. A single `saveChanges()` call persists all changes.

**Files:**
- `src/lib/data-access/unit-of-work.ts` — `UnitOfWork.repo(Type)` returns `IRepository<T>`; `saveChanges()` flushes to storage
- `src/lib/data-access/base-repository.ts` — CRUD: `list()`, `first(predicate)`, `add()`, `update()`, `remove()`
- `src/lib/common/data-access/repository-interface.ts` — `IRepository<T>` interface

**Usage pattern in features:**
```
const items = unitOfWork.repo(WeaponItem).list();
unitOfWork.repo(WeaponItem).add(newItem);
await unitOfWork.saveChanges();
```

---

## Dependency Injection

Uses `typed-inject` for constructor injection. All services declare their dependencies via a static `inject` property containing the token names.

**Registration:** `src/lib/infrastructure/app-injector.ts:14-22`

**Scopes:**
- `Scope.Singleton` — `AppSettings`, `BlobStorage`, `AppDatabaseContext`
- `Scope.Transient` — `UnitOfWork` (fresh instance per resolve)

**Declaring dependencies on a class:**
```typescript
export class MyFeature {
    public static inject = ["unitOfWork"] as const;
    constructor(private unitOfWork: IUnitOfWork) {}
}
```

---

## Result Pattern

Operations return `Result<T>` instead of throwing. Check `isSuccess`/`isFailure` before accessing `value` or `error`.

**File:** `src/lib/result/result.ts:18-52`

**Factory methods:**
- `Result.success(value?)` — wraps a successful value
- `Result.failure(ResultError)` — wraps an error; see `src/lib/result/result-error.ts`

**Error codes:** `src/lib/errors/error-code.ts`

---

## Event Bus

Components communicate by dispatching and listening to typed events through a global singleton event bus. This avoids direct component-to-component coupling.

**File:** `src/lib/events/event-bus.ts:11`

**API:** `EventBus.instance.register(type, callback)` / `unregister()` / `dispatch(event)`

**Base event:** `src/lib/events/app-event.ts`

**Convention:** Always call `unregister` in the component's cleanup/disconnectedCallback to avoid memory leaks. Event types live alongside their domain (e.g., `src/features/gear/` contains gear-related events).

---

## DTO + Mapper Pattern

Form data is captured in DTO classes with all-string fields (preserving raw input). Static mapper classes convert DTOs to domain objects, handling type coercion.

**DTOs (string fields, default values):**
- `src/features/gear/weapon-item-form-fields-dto.ts`
- `src/features/gear/armor-item-form-fields-dto.ts`
- `src/features/npcs/npc-form-fields-dto.ts`

**Mappers (static `fromFormFields()` method):**
- `src/features/gear/weapon-item-map.ts`
- `src/features/gear/gear-list-item-map.ts`
- `src/features/npcs/npc-map.ts`

---

## Fluent Validation Chain

Domain entities validate themselves via a chain of private methods that each return `this`. Errors accumulate in `validationResults` (inherited from base). The chain can also validate against the database (e.g., uniqueness checks).

**Example:** `src/features/gear/weapon-item.ts:49-55`
```typescript
public validate(unitOfWork: IUnitOfWork): string[] {
    super.validate(unitOfWork);
    this.validateCategory().validateRange().validateDamage()...;
    return this.validationResults;
}
```

NPC validation at `src/features/npcs/npc.ts:48-183` shows nested object validation (attacks, special abilities).

---

## Base Class Hierarchies

### Domain entities
- `src/lib/common/features/database-entity.ts` — `id` + `generateId()` + `validationResults`
- `src/features/gear/equipment-item.ts` — base gear with `name`, `cost`, `description`, `validate()`
- `src/features/gear/weapon-item.ts` / `armor-item.ts` — extend `EquipmentItem`

### Web Components
- `src/components/base.component.ts` — attaches Shadow DOM, renders templates, rewires `this.` callbacks via `window` namespace
- `src/components/pages/base-page.component.ts` — extends `BaseComponent`; waits for app initialization before rendering

---

## Singleton Services

Services that should have a single app-wide instance use the private constructor + static `instance` getter pattern.

**Examples:**
- `src/lib/events/event-bus.ts:11-33`
- `src/lib/logging/app-logger.ts`
- `src/lib/services/styles-service.ts`
- `src/features/sources/sources-service.ts`

---

## AppDatabaseContext (Entity Framework-inspired)

Central context mapping entity types to database collection names. All entity types must be registered here.

**File:** `src/lib/data-access/app-database-context.ts`

When adding a new entity type, register it in `AppDatabaseContext` and add its collection name to `src/lib/data-access/database-collection-names.ts`.

---

## New Player Character Wizard: Hot-Swappable Step Components

The `new-player-character-page` walks the user through character creation one step at a time. The page holds a single
`<form>` with an empty `#stepDiv` and PREVIOUS/NEXT buttons. On each step it removes the old step component from
`#stepDiv` and inserts the current step's component. Only one step component exists in the DOM at any time.

### The parts

| Layer | File | Role |
|-------|------|------|
| Generic state machine | `src/lib/wizard-state-machine/linear-wizard-state-machine.ts` | Tracks `currentIndex`; `moveNext()`/`movePrevious()` move only when the current step's `canMoveNext()`/`canMovePrevious()` allows it |
| Generic step | `src/lib/wizard-state-machine/linear-wizard-step.ts` | `canMoveNext()`/`canMovePrevious()` (both default `true`). Knows nothing about UI |
| PC step base | `src/features/player-characters/player-character-creation-wizard/player-character-wizard-step.ts` | `PlayerCharacterWizardStep` adds the shared `playerCharacter` and the `uiComponent` tag name |
| Concrete steps | `src/features/player-characters/player-character-creation-wizard/*-wizard-step.ts` | Pass `title` and `uiComponent` to `super()`; override `canMoveNext()` to validate against `playerCharacter` |
| Wizard | `src/features/player-characters/player-character-creation-wizard/player-character-creation-wizard.ts` | Lists the steps in order; `getCurrentUiComponent()`; `setXxx(...)` methods that write step data to `playerCharacter` |
| Step component base | `src/components/base-new-player-character-wizard-component/base-new-player-character-wizard-component.ts` | Abstract `initialize(playerCharacter)` and `updatePlayer(wizard, formData)` |
| Host page | `src/components/pages/new-player-character/new-player-character.ts` | Renders, fills and reads the current step component; handles navigation |

The UI tag name lives on `PlayerCharacterWizardStep`, **not** on the generic `WizardStepBase`. This keeps
`src/lib/wizard-state-machine/` free of UI concepts.

### How the wizard knows which component to show

Each concrete step names its custom-element tag in its constructor:

```typescript
export class RollStatsWizardStep extends PlayerCharacterWizardStep {
    constructor(playerCharacter: PlayerCharacter) {
        super(playerCharacter, "Roll Stats", "roll-stats");   // title, uiComponent tag
    }
}
```

`PlayerCharacterCreationWizard.getCurrentUiComponent()` casts the current step to `PlayerCharacterWizardStep` and returns
its `uiComponent`. The step objects carry their own tag names, so the page needs no lookup table and the step list stays
the only place that defines the steps.

### How the hot-swap works (`new-player-character.ts`)

`renderCurrentStep()` runs in `connectedCallback()` after the page template renders, and again after each successful move:

1. `document.createElement(this.wizard.getCurrentUiComponent())` builds the step component.
2. Sets `id` **and** `name` to `"formFields"`. The page reads the element back with `#formFields`, and the form-data key
   is `"formFields"`.
3. `#stepDiv.replaceChildren()` removes the old step component, then `appendChild` adds the new one.
4. `hydrateStepElement()` casts the new element to `BaseNewPlayerCharacterWizardComponent` and calls
   `initialize(this.playerCharacter)`, which fills the inputs from data already entered.
5. `enableDisablePreviousButton()` sets `#previousButton.disabled = !wizard.canMovePrevious()`.

**Order matters: append before you initialize.** `createElement` runs the constructor, but the step's shadow DOM stays
empty until `connectedCallback()` calls `render(html)`, and `connectedCallback()` runs only after the element is in the
document. If `initialize()` runs before `appendChild`, its `querySelector` calls return `null`.

### How data moves between steps

Both buttons are `type="submit"`, so either one fires the form's `onsubmit="this.handleFormSubmit(event)"`:

1. `handleFormSubmit` calls `preventDefault()` and dispatches `UiReportableErrorClearedEvent`.
2. **Before** any move, it saves the outgoing step's values:
   `this.stepElement.updatePlayer(this.wizard, new FormData(form))`.
3. `event.submitter?.id` (`"previousButton"`/`"nextButton"`) chooses `movePrevious()` or `moveNext()`.
4. The move returns `false` when the current step's `canMoveNext()` fails. The current component then stays on screen.
   It returns `true` on success, and `renderCurrentStep()` swaps in the new component.

Values reach the `FormData` because every step component is a **form-associated custom element**. `BaseFormComponent`
sets `static formAssociated = true` and calls `ElementInternals.setFormValue(dto.toJson())` from `updateFormValue()`.
Each step component then reads its own JSON back with `formData.get("formFields")`, turns it into its DTO with
`XxxFormFieldsDto.createFromJson(...)`, and calls a wizard setter, for example `wizard.setBaseStats(...)`.

Values are saved on PREVIOUS as well as NEXT, so going back never loses input. The step's `canMoveNext()` checks
`playerCharacter`, which `updatePlayer` has just written, so validation always uses the latest input.

### Step component contract

A step component extends `BaseNewPlayerCharacterWizardComponent` (which extends `BaseFormComponent` → `BaseComponent`) and must:

- Call `super(new XxxFormFieldsDto())` in its constructor.
- Call `this.render(html)` and then `this.updateFormValue()` in `connectedCallback()`.
- Implement `initialize(playerCharacter)`: build a DTO from `playerCharacter` fields (`?.toString() ?? ""`) and pass it
  to `setInitialFormValues`.
- Implement `setInitialFormValues(dto)`: write each value to its input **and** to `getFormFieldsDto<XxxFormFieldsDto>()`,
  then call `updateFormValue()`.
- Implement `updatePlayer(wizard, formData)`: parse `formData.get("formFields")` into the DTO and call the matching
  `PlayerCharacterCreationWizard` setter. Don't write to `PlayerCharacter` directly.
- Call `updateFormValue()` after every change to the DTO (input handlers, dice rolls), so the form value stays current.
- Make its HTML event handlers `public`. `BaseComponent` rewrites `this.` in the template to `window.componentN.`.
- Register with `customElements.define("<tag>", ...)`, using the same tag as the step's `uiComponent`.

You never import step components by hand. `src/index.ts` loads every `.ts` file under `src/` with `require.context`.

**Reference implementation:** `src/components/roll-stats/roll-stats.ts` + `roll-stats.html`.

### Adding a new step component

1. **DTO**: create `src/features/player-characters/<name>-form-fields-dto.ts`. Extend `BaseDto`, use only string fields
   with `""` defaults, and add a static `createFromJson()`. Model it on `stats-form-fields-dto.ts`.
2. **Wizard setter**: add `setXxx(...)` to `PlayerCharacterCreationWizard`. It writes the step's data to `playerCharacter`.
3. **Step class**: in `*-wizard-step.ts`, make sure the `uiComponent` passed to `super()` matches the new tag. Override
   `canMoveNext()` with the `playerCharacter.validateXxx()` checks this step needs. If the step is new, add it to the
   array in the `PlayerCharacterCreationWizard` constructor in the right order, and update the step-count and order tests.
4. **Component**: create `src/components/<tag>/<tag>.ts` and `<tag>.html`, following the contract above.
5. **Tests**: add AAA tests in `tests/pcs/player-character-creation-wizard.test.ts` for the new setter and for the step's
   `canMoveNext()` gating. `src/components/` is outside Jest's coverage scope, so check the swap by hand with
   `npm run serve`.

**Gotcha:** if a step's `uiComponent` names a tag that has no component yet, `createElement` returns a plain
`HTMLElement`. `initialize()` then throws on that element as soon as the user reaches the step. Build each step's
component before the step ahead of it can pass validation.
