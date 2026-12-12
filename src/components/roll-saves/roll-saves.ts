import html from "./roll-saves.html";
import { SavesFormFieldsDto } from "../../features/player-characters/saves-form-fields-dto";
import { DiceRoller } from "../../lib/dice-rollers/dice-roller";
import { StringService } from "../../lib/services/string-service";
import { BaseNewPlayerCharacterWizardComponent } from "../base-new-player-character-wizard-component/base-new-player-character-wizard-component";
import { PlayerCharacter } from "../../features/player-characters/player-character";
import { PlayerCharacterCreationWizard } from "../../features/player-characters/player-character-creation-wizard/player-character-creation-wizard";

export class RollSavesComponent extends BaseNewPlayerCharacterWizardComponent {
    private _diceRoller: DiceRoller;

    public get sanityInputElement(): HTMLInputElement {
        return this.shadow.querySelector("#inputSanity") as HTMLInputElement;
    }

    public get fearInputElement(): HTMLInputElement {
        return this.shadow.querySelector("#inputFear") as HTMLInputElement;
    }

    public get bodyInputElement(): HTMLInputElement {
        return this.shadow.querySelector("#inputBody") as HTMLInputElement;
    }

    constructor() {
        super(new SavesFormFieldsDto());
        this._diceRoller = new DiceRoller();
    }

    public connectedCallback() {
        this.render(html);
        this.updateFormValue();
    }

    public initialize(playerCharacter: PlayerCharacter) {
        this.setInitialFormValues(
            new SavesFormFieldsDto(
                playerCharacter.baseSanity?.toString() ?? "",
                playerCharacter.baseFear?.toString() ?? "",
                playerCharacter.baseBody?.toString() ?? "",
            ),
        );
    }

    public setInitialFormValues(dto: SavesFormFieldsDto) {
        this.setSanity(dto.sanity);
        this.setFear(dto.fear);
        this.setBody(dto.body);
        this.updateFormValue();
    }

    private setSanity(value: string) {
        this.sanityInputElement.value = value;
        this.getFormFieldsDto<SavesFormFieldsDto>().sanity = value;
    }

    private setFear(value: string) {
        this.fearInputElement.value = value;
        this.getFormFieldsDto<SavesFormFieldsDto>().fear = value;
    }

    private setBody(value: string) {
        this.bodyInputElement.value = value;
        this.getFormFieldsDto<SavesFormFieldsDto>().body = value;
    }

    public updatePlayer(wizard: PlayerCharacterCreationWizard, formData: FormData) {
        const dto = this.getDtoFromFormData(formData);
        wizard.setBaseSaves(Number(dto.sanity), Number(dto.fear), Number(dto.body));
    }

    private getDtoFromFormData(formData: FormData): SavesFormFieldsDto {
        return SavesFormFieldsDto.createFromJson(
            formData.get("formFields")?.toString() ?? new SavesFormFieldsDto().toJson(),
        );
    }

    /** Mothership 1e: roll 2d10 + 10 for each save. */
    private rollSave(): string {
        return this._diceRoller.roll(10, 2, 10).toString();
    }

    private rollSanitySave() {
        this.setSanity(this.rollSave());
        this.updateFormValue();
    }

    private rollFearSave() {
        this.setFear(this.rollSave());
        this.updateFormValue();
    }

    private rollBodySave() {
        this.setBody(this.rollSave());
        this.updateFormValue();
    }

    public handleOnSanityInput(event: Event) {
        this.setSanity(StringService.instance.normalizeTo0to100(this.sanityInputElement.value));
        this.updateFormValue();
    }

    public handleOnFearInput(event: Event) {
        this.setFear(StringService.instance.normalizeTo0to100(this.fearInputElement.value));
        this.updateFormValue();
    }

    public handleOnBodyInput(event: Event) {
        this.setBody(StringService.instance.normalizeTo0to100(this.bodyInputElement.value));
        this.updateFormValue();
    }

    public handleRollSanityButtonClick(event: MouseEvent) {
        this.rollSanitySave();
    }

    public handleRollFearButtonClick(event: MouseEvent) {
        this.rollFearSave();
    }

    public handleRollBodyButtonClick(event: MouseEvent) {
        this.rollBodySave();
    }

    public handleRollAllButtonClick(event: MouseEvent) {
        this.rollSanitySave();
        this.rollFearSave();
        this.rollBodySave();
    }
}

customElements.define("roll-saves", RollSavesComponent);
