---
name: create-wizard-step-component
description: Build or finish a step UI component for the new-player-character wizard (e.g. roll-saves, choose-class, roll-health, gain-stress, note-trauma-response, choose-skills, roll-loadout, finishing). Use when asked to add, implement or flesh out a step of PlayerCharacterCreationWizard, or a Web Component that new-player-character-page swaps into #stepDiv.
---

# Create a wizard step component

The `new-player-character-page` swaps one step component at a time into `#stepDiv`. The page knows these components only
through `BaseNewPlayerCharacterWizardComponent`. That makes every step component interchangeable, as long as it follows
the contract below.

Before you start, read the section **"New Player Character Wizard: Hot-Swappable Step Components"** in
`.claude/docs/architectural_patterns.md`. Then copy the reference implementation:
`src/components/roll-stats/roll-stats.ts` and `roll-stats.html`.

## 0. Gather the facts

- The step's tag: the `uiComponent` string that its `*-wizard-step.ts` passes to `super()` in
  `src/features/player-characters/player-character-creation-wizard/`.
- The `PlayerCharacter` fields this step sets (`src/features/player-characters/player-character.ts`) and the
  `validateXxx()` methods that already exist for them.
- What the step does under the Mothership rules (see `docs/character-creation-wizard-design.md`). If the inputs or rolls
  are unclear, ask the user. Don't invent rules.
- Whether `src/components/<tag>/` already holds a stub (for example, `roll-saves` is a stub). If so, finish it rather
  than recreating it.

## 1. DTO: `src/features/player-characters/<name>-form-fields-dto.ts`

- `extends BaseDto`. All fields are `string`. Constructor parameters are optional and default to `""`.
- `static createFromJson(jsonStr)` parses the JSON and returns a new DTO, using `?? ""` for each field.
- Model it on `stats-form-fields-dto.ts` / `saves-form-fields-dto.ts`.

## 2. Wizard setter: `player-character-creation-wizard.ts`

Add `public setXxx(...)`, which writes the typed values to `this.playerCharacter`. Step components call this setter.
They never write to `PlayerCharacter` directly.

## 3. Step class: `<name>-wizard-step.ts`

- Make sure `super(playerCharacter, "<Title>", "<tag>")` uses the exact tag you will register.
- Override `canMoveNext()` and return the `&&` of the `playerCharacter.validateXxx()` checks this step needs. Pass
  `unitOfWork` into the step's constructor only if validation needs the database (see `ChooseClassWizardStep`).
- If this is a **brand-new** step, add it to the `super([...])` array in `PlayerCharacterCreationWizard` in the right
  position. Then update the step-count and step-order tests in `tests/pcs/player-character-creation-wizard.test.ts`.

## 4. Component: `src/components/<tag>/<tag>.ts` + `<tag>.html`

```typescript
import html from "./<tag>.html";
import { XxxFormFieldsDto } from "../../features/player-characters/<name>-form-fields-dto";
import { BaseNewPlayerCharacterWizardComponent } from "../base-new-player-character-wizard-component/base-new-player-character-wizard-component";
import { PlayerCharacter } from "../../features/player-characters/player-character";
import { PlayerCharacterCreationWizard } from "../../features/player-characters/player-character-creation-wizard/player-character-creation-wizard";

export class XxxComponent extends BaseNewPlayerCharacterWizardComponent {
    constructor() {
        super(new XxxFormFieldsDto());
    }

    public connectedCallback() {
        this.render(html);
        this.updateFormValue();
    }

    public initialize(playerCharacter: PlayerCharacter) {
        this.setInitialFormValues(new XxxFormFieldsDto(playerCharacter.someField?.toString() ?? "" /* , ... */));
    }

    public setInitialFormValues(dto: XxxFormFieldsDto) {
        // For each field: set the <input>.value AND this.getFormFieldsDto<XxxFormFieldsDto>().field
        this.updateFormValue();
    }

    public updatePlayer(wizard: PlayerCharacterCreationWizard, formData: FormData) {
        const dto = XxxFormFieldsDto.createFromJson(
            formData.get("formFields")?.toString() ?? new XxxFormFieldsDto().toJson(),
        );
        wizard.setXxx(/* Number(dto.field), ... */);
    }
}

customElements.define("<tag>", XxxComponent);
```

Rules:

- Write each field through a private `setField(value)` helper. It updates the input element and the DTO together.
  Every input handler and dice roll must then call `this.updateFormValue()`. Without that call, the form value is out
  of date when the page builds its `FormData`.
- Template handlers use `this.method(event)` (for example `oninput="this.handleOnXxxInput(event)"`), and the methods must
  be `public`. `BaseComponent` rewrites `this.` to `window.componentN.`.
- Buttons inside the step (ROLL, etc.) must not submit the form. Use `<primary-button>` the way `roll-stats.html` does,
  or `type="button"`. The page's PREVIOUS/NEXT buttons are the only submit buttons.
- Roll dice with `DiceRoller` from `src/lib/dice-rollers/dice-roller.ts`. Clean up free-text numeric input the way
  `roll-stats.ts` does in `normalizeTo0to100`.
- Style with Tailwind classes that match `roll-stats.html`.
- Don't import the component anywhere. `src/index.ts` picks it up automatically.
- Don't edit `new-player-character.ts`. The page already handles every step through the base class. If you think it
  needs to change, the step probably breaks the contract.

## 5. Tests

Add AAA tests (see `.claude/docs/automated_testing_patterns.md`) to `tests/pcs/player-character-creation-wizard.test.ts`
for:

- The new `setXxx` setter writing the expected `PlayerCharacter` fields.
- `moveNext()` returning `false` on invalid data and `true` on valid data for this step.

Run `npm test`. Components are outside Jest's coverage scope.

## 6. Verify by hand

Run `npm run serve`, open `http://localhost:4000`, go to New Player Character, and check that:

- The step appears after NEXT from the previous step, and NEXT is blocked while its data is invalid.
- Going PREVIOUS and then NEXT again keeps the values you entered.
- After PREVIOUS from the following step, this step reappears with its values filled in.

If you can't run the browser, tell the user these checks are still to do.
