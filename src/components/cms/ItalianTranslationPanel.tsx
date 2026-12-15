import React, { useState, useEffect } from 'react';
import { Globe, AlertTriangle, Sparkles, Save } from 'lucide-react';
import { translationsApi, TranslationResourceType } from '@/lib/api/translations';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';

interface FieldSpec {
  key: string;
  label: string;
  multiline?: boolean;
}

interface ItalianTranslationPanelProps {
  resourceType: TranslationResourceType;
  entityId?: string;
  fields: FieldSpec[];
  englishValues: Record<string, string>;
  initialItValues?: Record<string, string> | null;
  isStale?: boolean;
  onSaveIt: (content: Record<string, string>) => Promise<any>;
}

export const ItalianTranslationPanel: React.FC<ItalianTranslationPanelProps> = ({
  resourceType,
  entityId,
  fields,
  englishValues,
  initialItValues,
  isStale = false,
  onSaveIt,
}) => {
  const toast = useToast();
  const [itValues, setItValues] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [staleWarning, setStaleWarning] = useState(isStale);

  useEffect(() => {
    setItValues(initialItValues ? { ...initialItValues } : {});
    setStaleWarning(isStale);
  }, [initialItValues, isStale, entityId]);

  if (!entityId) {
    return (
      <div className="p-4 rounded-xl bg-surface border border-theme text-xs text-muted">
        Save the English record first to enable Italian (IT) translation management.
      </div>
    );
  }

  const handleGenerate = async () => {
    const hasExisting = Object.values(itValues).some((v) => typeof v === 'string' && v.trim().length > 0);
    if (
      hasExisting &&
      !window.confirm('Existing Italian translation fields will be replaced in the preview. Continue?')
    ) {
      return;
    }

    setIsGenerating(true);
    try {
      const res = await translationsApi.generateItalianPreview({
        resourceType,
        fields: englishValues,
      });
      setItValues((prev) => ({ ...prev, ...res.translatedFields }));
      toast.success('Italian draft generated for review. Click Save Italian Translation to persist.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to generate Italian translation');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveIt(itValues);
      setStaleWarning(false);
      toast.success('Italian translation saved');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save Italian translation');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-surface border border-theme space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme pb-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-primary">Italian Translation (IT)</h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={isGenerating}
            onClick={handleGenerate}
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
          >
            Generate IT Draft (DeepL)
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={isSaving}
            onClick={handleSave}
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            Save Italian Translation
          </Button>
        </div>
      </div>

      {staleWarning && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>English source content changed since this Italian translation was last saved.</span>
        </div>
      )}

      <div className="space-y-3">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="block text-xs text-muted mb-1">
              {f.label} <span className="text-[11px] opacity-60">(EN: {englishValues[f.key] || '—'})</span>
            </label>
            {f.multiline ? (
              <textarea
                rows={3}
                value={itValues[f.key] || ''}
                onChange={(e) => setItValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm text-primary"
              />
            ) : (
              <input
                type="text"
                value={itValues[f.key] || ''}
                onChange={(e) => setItValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm text-primary"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
