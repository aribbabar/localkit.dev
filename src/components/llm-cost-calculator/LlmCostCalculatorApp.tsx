import styles from "./LlmCostCalculatorApp.module.css";
import shared from "../ui/Shared.module.css";
import { useEffect, useMemo, useState } from "react";
import Autocomplete, { type AutocompleteOption } from "../ui/Autocomplete";
import Modal from "../ui/Modal";
import {
  DEFAULT_LLM_COST_PREFERENCES,
  DEFAULT_LLM_MODELS,
  calculateLlmUsageCost,
  createLlmModelId,
  getLlmCostModels,
  isDefaultLlmModel,
  loadLlmCostPreferences,
  normalizeNumericInput,
  resetDefaultLlmModel,
  saveLlmCostPreferences,
  sanitizeLlmModel,
  type LlmCostPreferences,
  type LlmModel,
} from "../../lib/llm-cost";

interface ModelFormState {
  name: string;
  provider: string;
  inputCostPerMillion: string;
  outputCostPerMillion: string;
}

interface PricingEditorState {
  mode: "add" | "edit";
  modelId: string;
  form: ModelFormState;
}

const CURRENCY_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});

const NUMBER_FORMATTER = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 3,
});

const DEFAULT_MODEL_BY_ID = new Map(
  DEFAULT_LLM_MODELS.map((model) => [model.id, model]),
);

const EMPTY_MODEL_FORM: ModelFormState = {
  name: "",
  provider: "",
  inputCostPerMillion: "",
  outputCostPerMillion: "",
};

const panelClass = styles.panel;
const fieldClass = styles.field;
const quietButtonClass = styles.quietButton;

function formatCost(value: number) {
  if (value > 0 && value < 0.000001) return "<$0.000001";
  return CURRENCY_FORMATTER.format(value);
}

function formatRate(value: number) {
  return `$${NUMBER_FORMATTER.format(value)}`;
}

function modelToForm(model: LlmModel): ModelFormState {
  return {
    name: model.name,
    provider: model.provider,
    inputCostPerMillion: String(model.inputCostPerMillion),
    outputCostPerMillion: String(model.outputCostPerMillion),
  };
}

function formToModel(form: ModelFormState, id: string): LlmModel | null {
  return sanitizeLlmModel({
    id,
    name: form.name,
    provider: form.provider,
    inputCostPerMillion: form.inputCostPerMillion,
    outputCostPerMillion: form.outputCostPerMillion,
  });
}

function hasDefaultOverride(preferences: LlmCostPreferences, modelId: string) {
  return Boolean(preferences.defaultModelOverrides[modelId]);
}

export default function LlmCostCalculatorApp() {
  const [preferences, setPreferences] = useState(DEFAULT_LLM_COST_PREFERENCES);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [pricingEditor, setPricingEditor] = useState<PricingEditorState | null>(
    null,
  );
  const [editorError, setEditorError] = useState("");
  const [notice, setNotice] = useState("");

  const models = useMemo(() => getLlmCostModels(preferences), [preferences]);
  const selectedModel = models.find(
    (model) => model.id === preferences.selectedModelId,
  );
  const selectedIsDefault = selectedModel
    ? isDefaultLlmModel(selectedModel.id)
    : false;
  const selectedHasOverride =
    selectedModel && selectedIsDefault
      ? hasDefaultOverride(preferences, selectedModel.id)
      : false;

  const inputTokens = normalizeNumericInput(preferences.inputTokens);
  const outputTokens = normalizeNumericInput(preferences.outputTokens);
  const costBreakdown =
    selectedModel && inputTokens !== null && outputTokens !== null
      ? calculateLlmUsageCost(selectedModel, inputTokens, outputTokens)
      : null;

  const modelOptions: AutocompleteOption[] = models.map((model) => ({
    id: model.id,
    label: model.name,
    description: `${model.provider} - ${formatRate(model.inputCostPerMillion)} input / ${formatRate(
      model.outputCostPerMillion,
    )} output per 1M`,
  }));

  useEffect(() => {
    setPreferences(loadLlmCostPreferences());
    setPreferencesLoaded(true);
  }, []);

  useEffect(() => {
    if (preferencesLoaded) saveLlmCostPreferences(preferences);
  }, [preferences, preferencesLoaded]);

  function updatePreferences(
    updater: (previous: LlmCostPreferences) => LlmCostPreferences,
  ) {
    setPreferences((previous) => updater(previous));
  }

  function selectModel(modelId: string) {
    const nextModel = models.find((model) => model.id === modelId);
    if (!nextModel) return;

    setPreferences((previous) => ({ ...previous, selectedModelId: modelId }));
    setNotice("");
  }

  function openAddModel() {
    setPricingEditor({
      mode: "add",
      modelId: "",
      form: EMPTY_MODEL_FORM,
    });
    setEditorError("");
  }

  function openEditModel() {
    if (!selectedModel) return;

    setPricingEditor({
      mode: "edit",
      modelId: selectedModel.id,
      form: modelToForm(selectedModel),
    });
    setEditorError("");
  }

  function updateEditorForm(update: Partial<ModelFormState>) {
    setPricingEditor((previous) =>
      previous
        ? {
            ...previous,
            form: {
              ...previous.form,
              ...update,
            },
          }
        : previous,
    );
  }

  function closeEditor() {
    setPricingEditor(null);
    setEditorError("");
  }

  function saveEditorModel() {
    if (!pricingEditor) return;

    const nextId =
      pricingEditor.mode === "add"
        ? createLlmModelId(
            models,
            pricingEditor.form.name || "Custom model",
            pricingEditor.form.provider || "Custom",
          )
        : pricingEditor.modelId;

    const nextModel = formToModel(pricingEditor.form, nextId);
    if (!nextModel) {
      setEditorError(
        "Enter a model name, provider, and non-negative input/output rates.",
      );
      return;
    }

    updatePreferences((previous) => {
      if (pricingEditor.mode === "add") {
        return {
          ...previous,
          selectedModelId: nextModel.id,
          customModels: [...previous.customModels, nextModel],
        };
      }

      if (isDefaultLlmModel(nextModel.id)) {
        return {
          ...previous,
          defaultModelOverrides: {
            ...previous.defaultModelOverrides,
            [nextModel.id]: nextModel,
          },
        };
      }

      return {
        ...previous,
        customModels: previous.customModels.map((model) =>
          model.id === nextModel.id ? nextModel : model,
        ),
      };
    });
    setNotice(
      pricingEditor.mode === "add"
        ? `${nextModel.name} added to local storage.`
        : `${nextModel.name} saved in this browser.`,
    );
    closeEditor();
  }

  function deleteSelectedModel() {
    if (!selectedModel || selectedIsDefault) return;

    setPreferences((previous) => ({
      ...previous,
      selectedModelId: "",
      customModels: previous.customModels.filter(
        (model) => model.id !== selectedModel.id,
      ),
    }));
    setNotice(`${selectedModel.name} deleted from local storage.`);
    closeEditor();
  }

  function resetSelectedDefault() {
    if (!selectedModel || !selectedIsDefault) return;

    const defaultModel = DEFAULT_MODEL_BY_ID.get(selectedModel.id);
    if (!defaultModel) return;

    setPreferences((previous) =>
      resetDefaultLlmModel(previous, selectedModel.id),
    );
    setNotice(`${defaultModel.name} reset to the default pricing.`);
    closeEditor();
  }

  return (
    <div className={shared.fields}>
      <section className={`${panelClass} ${styles.calculator}`}>
        <div className={styles.layout}>
          <div className={styles.inputs}>
            <div className={styles.header}>
              <div>
                <p className={styles.eyebrow}>Cost estimate</p>
                <h2 className={styles.title}>Model usage</h2>
                <p className={styles.summary}>
                  Pricing is USD per 1 million tokens. Counts and custom pricing
                  stay in this browser.
                </p>
              </div>

              {selectedModel && (
                <ModelBadge
                  label={selectedIsDefault ? "Default model" : "Custom model"}
                  hasOverride={Boolean(selectedHasOverride)}
                />
              )}
            </div>

            <div className={styles.models}>
              <Autocomplete
                id="llm-model"
                label="Model"
                options={modelOptions}
                value={selectedModel?.id ?? ""}
                onChange={selectModel}
                placeholder="Search models"
                emptyLabel="No models match that search"
              />

              {selectedModel && <SelectedModelRates model={selectedModel} />}
            </div>

            <div className={styles.fields}>
              <TokenField
                label="Input tokens"
                value={preferences.inputTokens}
                onChange={(value) =>
                  updatePreferences((previous) => ({
                    ...previous,
                    inputTokens: value,
                  }))
                }
              />
              <TokenField
                label="Output tokens"
                value={preferences.outputTokens}
                onChange={(value) =>
                  updatePreferences((previous) => ({
                    ...previous,
                    outputTokens: value,
                  }))
                }
              />
            </div>
          </div>

          <ResultPanel
            costBreakdown={costBreakdown}
            hasSelectedModel={Boolean(selectedModel)}
          />
        </div>
      </section>

      <section className={`${panelClass} ${styles.comparison}`}>
        <div className={styles.comparisonHeader}>
          <div>
            <p className={styles.comparisonLabel}>Pricing</p>
            <h3 className={styles.comparisonTitle}>Model pricing</h3>
            <p className={styles.description}>
              Add a custom model or edit pricing for the selected model in a
              focused dialog.
            </p>
          </div>
          <button type="button" onClick={openAddModel} className={styles.save}>
            <PlusIcon />
            Add model
          </button>
        </div>

        <div className={styles.results}>
          <div className={styles.result}>
            <p className={styles.label}>Selected model</p>
            <p className={styles.total}>
              {selectedModel?.name ?? "No model selected"}
            </p>
            {selectedModel && (
              <p className={shared.hint}>
                {selectedModel.provider} ·{" "}
                {formatRate(selectedModel.inputCostPerMillion)} input /{" "}
                {formatRate(selectedModel.outputCostPerMillion)} output per 1M
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={openEditModel}
            disabled={!selectedModel}
            className={`${quietButtonClass} ${styles.action}`}
          >
            Edit model
          </button>
        </div>

        {notice && <p className={styles.warning}>{notice}</p>}
      </section>

      <ModelPricingModal
        editor={pricingEditor}
        editorError={editorError}
        selectedIsDefault={selectedIsDefault}
        selectedHasOverride={Boolean(selectedHasOverride)}
        onClose={closeEditor}
        onFormChange={updateEditorForm}
        onSave={saveEditorModel}
        onResetDefault={resetSelectedDefault}
        onDelete={deleteSelectedModel}
      />
    </div>
  );
}

function ModelPricingModal({
  editor,
  editorError,
  selectedIsDefault,
  selectedHasOverride,
  onClose,
  onFormChange,
  onSave,
  onResetDefault,
  onDelete,
}: {
  editor: PricingEditorState | null;
  editorError: string;
  selectedIsDefault: boolean;
  selectedHasOverride: boolean;
  onClose: () => void;
  onFormChange: (update: Partial<ModelFormState>) => void;
  onSave: () => void;
  onResetDefault: () => void;
  onDelete: () => void;
}) {
  const isEditing = editor?.mode === "edit";

  return (
    <Modal
      isOpen={Boolean(editor)}
      title={isEditing ? "Edit model pricing" : "Add model"}
      description={
        isEditing
          ? "Update the selected model pricing stored in this browser."
          : "Create a custom model and save its pricing locally."
      }
      onClose={onClose}
    >
      {editor && (
        <div className={styles.dialogBody}>
          <div className={styles.fields}>
            <TextField
              label="Model name"
              value={editor.form.name}
              autoFocus
              onChange={(value) => onFormChange({ name: value })}
            />
            <TextField
              label="Provider"
              value={editor.form.provider}
              onChange={(value) => onFormChange({ provider: value })}
            />
          </div>

          <div className={styles.fields}>
            <TextField
              label="Input $ / 1M"
              inputMode="decimal"
              value={editor.form.inputCostPerMillion}
              onChange={(value) => onFormChange({ inputCostPerMillion: value })}
            />
            <TextField
              label="Output $ / 1M"
              inputMode="decimal"
              value={editor.form.outputCostPerMillion}
              onChange={(value) =>
                onFormChange({ outputCostPerMillion: value })
              }
            />
          </div>

          {editorError && <p className={styles.notice}>{editorError}</p>}

          <div className={styles.actions}>
            <button
              type="button"
              onClick={onSave}
              className={styles.primaryButton}
            >
              {isEditing ? "Save pricing" : "Add model"}
            </button>
            {isEditing && selectedIsDefault && (
              <button
                type="button"
                onClick={onResetDefault}
                disabled={!selectedHasOverride}
                className={quietButtonClass}
              >
                Reset default
              </button>
            )}
            {isEditing && !selectedIsDefault && (
              <button
                type="button"
                onClick={onDelete}
                className={styles.secondaryButton}
              >
                Delete model
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={quietButtonClass}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function SelectedModelRates({ model }: { model: LlmModel }) {
  return (
    <div className={styles.tabs}>
      <RateStat
        label="Input / 1M"
        value={formatRate(model.inputCostPerMillion)}
      />
      <RateStat
        label="Output / 1M"
        value={formatRate(model.outputCostPerMillion)}
      />
    </div>
  );
}

function ResultPanel({
  costBreakdown,
  hasSelectedModel,
}: {
  costBreakdown: ReturnType<typeof calculateLlmUsageCost>;
  hasSelectedModel: boolean;
}) {
  return (
    <aside className={styles.sidebar}>
      <p className={styles.comparisonLabel}>Estimated total</p>
      {costBreakdown ? (
        <>
          <p className={styles.estimate}>
            {formatCost(costBreakdown.totalCost)}
          </p>
          <div className={styles.breakdown}>
            <CostRow
              label="Input"
              value={formatCost(costBreakdown.inputCost)}
            />
            <CostRow
              label="Output"
              value={formatCost(costBreakdown.outputCost)}
            />
          </div>
        </>
      ) : (
        <p className={styles.hint}>
          {hasSelectedModel
            ? "Enter non-negative token counts to calculate the estimate."
            : "Select a model to calculate the estimate."}
        </p>
      )}
    </aside>
  );
}

function TokenField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={shared.block}>
      <span className={shared.fieldLabel}>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="0"
        className={styles.numeric}
      />
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder = "",
  inputMode = "text",
  autoFocus = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: "text" | "decimal";
  autoFocus?: boolean;
}) {
  return (
    <label className={shared.block}>
      <span className={shared.fieldLabel}>{label}</span>
      <input
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        data-initial-focus={autoFocus || undefined}
        className={fieldClass}
      />
    </label>
  );
}

function RateStat({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metric}>
      <p className={styles.metricLabel}>{label}</p>
      <p className={styles.metricValue}>{value}</p>
    </div>
  );
}

function CostRow({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.row}>
      <span className={shared.muted}>{label}</span>
      <span className={styles.value}>{value}</span>
    </div>
  );
}

function ModelBadge({
  label,
  hasOverride,
}: {
  label: string;
  hasOverride: boolean;
}) {
  return (
    <div className={styles.badges}>
      <span className={styles.badge}>{label}</span>
      {hasOverride && <span className={styles.status}>Local override</span>}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg
      className={shared.actionIcon}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 4.5v15m7.5-7.5h-15"
      />
    </svg>
  );
}
