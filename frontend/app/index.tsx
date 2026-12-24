import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Gerçek telefonda test ederken EXPO_PUBLIC_API_URL ile tam adres verilebilir.
// 10.0.2.2 yalnızca Android emülatöründe bilgisayara karşılık gelir.
const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android'
    ? 'http://10.0.2.2:8000/predict'
    : 'http://127.0.0.1:8000/predict');

const REQUEST_TIMEOUT_MS = 15000;

interface BurnoutFormData {
  Age: string;
  Gender: string;
  Education_Level: string;
  Employment_Status: string;
  Monthly_Income_USD: string;
  Work_Hours_Per_Week: string;
  Remote_Work: string;
  Job_Satisfaction: string;
  Work_Life_Balance: string;
  Sleep_Hours: string;
  Sleep_Quality: string;
  Stress_Level: string;
  Anxiety_Score: string;
  Depression_Score: string;
  Mood_Score: string;
  Emotional_Stability: string;
  Physical_Activity_Hours: string;
  Exercise_Frequency: string;
  Meditation_Minutes: string;
  Screen_Time_Hours: string;
  Social_Media_Hours: string;
  Gaming_Hours: string;
  Coffee_Cups_Per_Day: string;
  Alcohol_Consumption: string;
  Smoking: string;
  Healthy_Diet: string;
  Chronic_Stress: string;
  Family_History_Mental_Illness: string;
  Therapy_Attendance: string;
  Support_System: string;
  Life_Satisfaction: string;
  Productivity_Score: string;
  Absenteeism_Days: string;
}

type FieldKey = keyof BurnoutFormData;

type FieldConfig = { key: FieldKey; label: string } & (
  | { type: 'select'; options: string[] }
  | {
      type: 'number';
      min: number;
      max?: number;
      integer?: boolean;
      hint: string;
    }
);

interface PredictionResponse {
  burnout_score: number;
  risk_level: string;
  risk_label: string;
  risk_color: string;
}

interface StepConfig {
  title: string;
  subtitle: string;
  fields: FieldConfig[];
}

const YES_NO = ['Yes', 'No'];
const QUALITY = ['Poor', 'Average', 'Good', 'Excellent'];

// Ekranda Türkçe gösterilir; API'ye İngilizce değerler aynen gönderilir.
const OPTION_LABELS: Record<string, string> = {
  Female: 'Kadın',
  Male: 'Erkek',
  Other: 'Diğer',
  'High School': 'Lise',
  Diploma: 'Ön lisans',
  Bachelor: 'Lisans',
  Master: 'Yüksek lisans',
  PhD: 'Doktora',
  Employed: 'Çalışan',
  'Self-Employed': 'Serbest çalışan',
  Student: 'Öğrenci',
  Unemployed: 'Çalışmıyor',
  Yes: 'Evet',
  No: 'Hayır',
  Poor: 'Zayıf',
  Average: 'Orta',
  Good: 'İyi',
  Excellent: 'Çok iyi',
  Low: 'Düşük',
  Moderate: 'Orta',
  High: 'Yüksek',
  Never: 'Hiç',
  Rarely: 'Nadiren',
  Weekly: 'Haftalık',
  Daily: 'Her gün',
};

const STEPS: StepConfig[] = [
  {
    title: 'Kişisel Bilgiler',
    subtitle: 'Temel profil bilgileriniz.',
    fields: [
      { key: 'Age', label: 'Yaş', type: 'number', min: 1, max: 120, hint: 'Örnek: 28' },
      { key: 'Gender', label: 'Cinsiyet', type: 'select', options: ['Female', 'Male', 'Other'] },
      {
        key: 'Education_Level',
        label: 'Eğitim seviyesi',
        type: 'select',
        options: ['High School', 'Diploma', 'Bachelor', 'Master', 'PhD'],
      },
      {
        key: 'Employment_Status',
        label: 'İstihdam durumu',
        type: 'select',
        options: ['Employed', 'Self-Employed', 'Student', 'Unemployed'],
      },
      {
        key: 'Monthly_Income_USD',
        label: 'Aylık gelir (USD)',
        type: 'number',
        min: 0,
        hint: 'Binlik ayırıcı kullanmayın. Örnek: 4500',
      },
      {
        key: 'Work_Hours_Per_Week',
        label: 'Haftalık çalışma saati',
        type: 'number',
        min: 0,
        max: 168,
        integer: true,
        hint: 'Örnek: 40',
      },
    ],
  },
  {
    title: 'İş ve Uyku',
    subtitle: 'Çalışma düzeniniz ve uyku alışkanlıklarınız.',
    fields: [
      { key: 'Remote_Work', label: 'Uzaktan çalışma', type: 'select', options: YES_NO },
      { key: 'Job_Satisfaction', label: 'İş memnuniyeti', type: 'number', min: 1, max: 10, hint: '1 (çok düşük) – 10 (çok yüksek)' },
      { key: 'Work_Life_Balance', label: 'İş-yaşam dengesi', type: 'number', min: 1, max: 10, hint: '1 (çok kötü) – 10 (çok iyi)' },
      { key: 'Sleep_Hours', label: 'Günlük uyku süresi (saat)', type: 'number', min: 0, max: 24, hint: 'Örnek: 7,5' },
      { key: 'Sleep_Quality', label: 'Uyku kalitesi', type: 'select', options: QUALITY },
      { key: 'Stress_Level', label: 'Stres seviyesi', type: 'select', options: ['Low', 'Moderate', 'High'] },
    ],
  },
  {
    title: 'Ruh Hali ve Aktivite',
    subtitle: 'Duygusal durumunuz ve fiziksel aktiviteniz.',
    fields: [
      { key: 'Anxiety_Score', label: 'Kaygı puanı', type: 'number', min: 0, max: 100, hint: '0 (hiç) – 100 (çok yoğun)' },
      { key: 'Depression_Score', label: 'Depresyon puanı', type: 'number', min: 0, max: 100, hint: '0 (hiç) – 100 (çok yoğun)' },
      { key: 'Mood_Score', label: 'Ruh hali puanı', type: 'number', min: 1, max: 10, hint: '1 (çok kötü) – 10 (çok iyi)' },
      { key: 'Emotional_Stability', label: 'Duygusal denge', type: 'number', min: 1, max: 10, integer: true, hint: '1 (çok düşük) – 10 (çok yüksek)' },
      { key: 'Physical_Activity_Hours', label: 'Haftalık spor (saat)', type: 'number', min: 0, max: 168, hint: 'Örnek: 3' },
      { key: 'Exercise_Frequency', label: 'Egzersiz sıklığı', type: 'select', options: ['Never', 'Rarely', 'Weekly', 'Daily'] },
    ],
  },
  {
    title: 'Dijital Yaşam ve Alışkanlıklar',
    subtitle: 'Ekran süresi, kahve ve benzeri alışkanlıklar.',
    fields: [
      { key: 'Meditation_Minutes', label: 'Günlük meditasyon (dakika)', type: 'number', min: 0, max: 1440, hint: 'Yapmıyorsanız 0 yazın' },
      { key: 'Screen_Time_Hours', label: 'Günlük ekran süresi (saat)', type: 'number', min: 0, max: 24, hint: 'Örnek: 6' },
      { key: 'Social_Media_Hours', label: 'Günlük sosyal medya (saat)', type: 'number', min: 0, max: 24, hint: 'Örnek: 2' },
      { key: 'Gaming_Hours', label: 'Günlük oyun (saat)', type: 'number', min: 0, max: 24, hint: 'Oynamıyorsanız 0 yazın' },
      { key: 'Coffee_Cups_Per_Day', label: 'Günlük kahve (fincan)', type: 'number', min: 0, max: 50, integer: true, hint: 'Örnek: 2' },
      { key: 'Alcohol_Consumption', label: 'Alkol tüketimi', type: 'select', options: YES_NO },
    ],
  },
  {
    title: 'Sağlık ve Destek',
    subtitle: 'Yaşam tarzınız ve destek sisteminiz.',
    fields: [
      { key: 'Smoking', label: 'Sigara kullanımı', type: 'select', options: YES_NO },
      { key: 'Healthy_Diet', label: 'Sağlıklı beslenme', type: 'select', options: YES_NO },
      { key: 'Chronic_Stress', label: 'Kronik stres', type: 'select', options: YES_NO },
      { key: 'Family_History_Mental_Illness', label: 'Ailede ruh sağlığı öyküsü', type: 'select', options: YES_NO },
      { key: 'Therapy_Attendance', label: 'Terapiye gitme', type: 'select', options: YES_NO },
      { key: 'Support_System', label: 'Destek sistemi', type: 'select', options: QUALITY },
    ],
  },
  {
    title: 'Yaşam Sonuçları',
    subtitle: 'Son üç bilgi, ardından risk analizi.',
    fields: [
      { key: 'Life_Satisfaction', label: 'Yaşam memnuniyeti', type: 'number', min: 1, max: 10, hint: '1 (çok düşük) – 10 (çok yüksek)' },
      { key: 'Productivity_Score', label: 'Verimlilik puanı', type: 'number', min: 0, max: 100, hint: '0 (çok düşük) – 100 (çok yüksek)' },
      { key: 'Absenteeism_Days', label: 'Aylık devamsızlık (gün)', type: 'number', min: 0, max: 31, integer: true, hint: 'Yoksa 0 yazın' },
    ],
  },
];

const ALL_FIELDS = STEPS.flatMap((s) => s.fields);

const EMPTY_FORM = Object.fromEntries(
  ALL_FIELDS.map((f) => [f.key, ''])
) as unknown as BurnoutFormData;

// Risk yalnızca renkle değil, simge ve metinle de anlatılır.
const RISK_STYLES: Record<string, { color: string; icon: string; title: string; message: string }> = {
  Low: {
    color: '#146C41',
    icon: '✓',
    title: 'Düşük risk',
    message: 'Tükenmişlik riskiniz düşük görünüyor.',
  },
  Moderate: {
    color: '#8F4A0C',
    icon: '!',
    title: 'Orta risk',
    message: 'Orta düzeyde tükenmişlik riskiniz var. Dinlenme ve iş yükü için önlem almayı düşünün.',
  },
  High: {
    color: '#A32A1E',
    icon: '⚠',
    title: 'Yüksek risk',
    message: 'Tükenmişlik riskiniz yüksek. Bir ruh sağlığı uzmanından destek almanız önerilir.',
  },
};

const normalizeNumber = (value: string) => value.trim().replace(',', '.');

function validateField(field: FieldConfig, value: string): string | null {
  if (!value.trim()) {
    return field.type === 'select' ? 'Bir seçenek işaretleyin.' : 'Bu alanı doldurun.';
  }
  if (field.type === 'select') return null;

  if (field.key === 'Monthly_Income_USD' && /[.,]\d{3}$/.test(value.trim())) {
    return 'Binlik ayırıcı olmadan yazın. Örnek: 4500';
  }
  const normalized = normalizeNumber(value);
  if (!/^\d+(\.\d+)?$/.test(normalized)) return 'Yalnızca rakam yazın. Örnek: 5';

  const num = Number(normalized);
  if (field.integer && !Number.isInteger(num)) return 'Ondalıksız bir sayı yazın.';
  if (field.max !== undefined && (num < field.min || num > field.max)) {
    return `${field.min} ile ${field.max} arasında bir değer yazın.`;
  }
  if (num < field.min) return `En az ${field.min} olmalı.`;
  return null;
}

function buildPayload(formData: BurnoutFormData) {
  return Object.fromEntries(
    ALL_FIELDS.map((f) => [
      f.key,
      f.type === 'number' ? Number(normalizeNumber(formData[f.key])) : formData[f.key],
    ])
  );
}

function AppButton({
  label,
  onPress,
  variant = 'primary',
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link';
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return [
          styles.button,
          variant === 'primary' && styles.buttonPrimary,
          variant === 'secondary' && styles.buttonSecondary,
          hovered && (variant === 'primary' ? styles.buttonPrimaryHover : styles.buttonHover),
          state.pressed && styles.pressed,
          style,
        ];
      }}
    >
      {busy ? <ActivityIndicator color="#FFF" /> : null}
      <Text
        style={[
          styles.buttonText,
          variant === 'primary' && styles.buttonTextPrimary,
          variant === 'link' && styles.buttonTextLink,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function OptionChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = value === option;
        const text = OPTION_LABELS[option] ?? option;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            accessibilityLabel={`${label}: ${text}`}
            onPress={() => onChange(option)}
            // react-native-web "radio" rolünde boşluk tuşunu kendisi işlemez.
            {...(Platform.OS === 'web'
              ? {
                  onKeyDown: (e: { key: string; preventDefault: () => void }) => {
                    if (e.key !== ' ') return;
                    e.preventDefault();
                    onChange(option);
                  },
                }
              : null)}
            style={(state) => [
              styles.chip,
              (state as { hovered?: boolean }).hovered && styles.buttonHover,
              selected && styles.chipSelected,
              state.pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
              {selected ? `✓ ${text}` : text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function BurnoutScreen() {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [formData, setFormData] = useState<BurnoutFormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ formData: BurnoutFormData; step: number } | null>(null);
  const [focused, setFocused] = useState<FieldKey | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const inputRefs = useRef<Partial<Record<FieldKey, React.ComponentRef<typeof TextInput> | null>>>({});
  const fieldY = useRef<Partial<Record<FieldKey, number>>>({});
  const abortRef = useRef<AbortController | null>(null);

  const currentStep = STEPS[step];
  const isLastStep = step === STEPS.length - 1;
  const filledCount = ALL_FIELDS.filter((f) => formData[f.key].trim() !== '').length;
  const errorCount = currentStep.fields.filter((f) => errors[f.key]).length;

  const scrollToTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });

  const goToStep = (next: number) => {
    setStep(next);
    setErrors({});
    setRequestError(null);
    setNotice(null);
    scrollToTop();
  };

  const cancelRequest = () => {
    if (!abortRef.current) return;
    abortRef.current.abort();
    abortRef.current = null;
    setLoading(false);
    setNotice('Tahmin iptal edildi. Yanıtlarınız duruyor.');
  };

  const goBack = () => {
    if (result) {
      setResult(null);
      return;
    }
    goToStep(Math.max(step - 1, 0));
  };

  // Android geri tuşu uygulamadan çıkmak yerine bir adım geri götürür.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (loading) {
        cancelRequest();
        return true;
      }
      if (result || step > 0) {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  });

  // Web'de Escape: süren isteği iptal eder, bilgi/hata kutularını kapatır.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (loading) cancelRequest();
      else {
        setRequestError(null);
        setNotice(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleChange = (field: FieldKey, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setRequestError(null);
    setNotice(null);
    setUndo(null);
  };

  const handleBlur = (field: FieldConfig) => {
    setFocused(null);
    const value = formData[field.key];
    if (value.trim()) {
      setErrors((prev) => ({ ...prev, [field.key]: validateField(field, value) ?? undefined }));
    }
  };

  const validateStep = () => {
    const found: Partial<Record<FieldKey, string>> = {};
    for (const field of currentStep.fields) {
      const message = validateField(field, formData[field.key]);
      if (message) found[field.key] = message;
    }
    setErrors(found);

    const first = currentStep.fields.find((f) => found[f.key]);
    if (!first) return true;
    inputRefs.current[first.key]?.focus();
    scrollRef.current?.scrollTo({ y: Math.max((fieldY.current[first.key] ?? 0) - 12, 0), animated: true });
    return false;
  };

  const goNext = () => {
    if (!validateStep()) return;
    setUndo(null);
    goToStep(Math.min(step + 1, STEPS.length - 1));
  };

  const handlePredict = async () => {
    if (abortRef.current || !validateStep()) return;

    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    setLoading(true);
    setRequestError(null);
    setNotice(null);

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(formData)),
        signal: controller.signal,
      });

      if (!response.ok) {
        console.warn('Tahmin isteği başarısız:', response.status, await response.text());
        setRequestError(
          response.status === 422
            ? 'Sunucu bazı yanıtları kabul etmedi. Değerleri kontrol edip tekrar deneyin.'
            : 'Sunucu şu anda tahmin üretemiyor. Biraz sonra tekrar deneyin.'
        );
        return;
      }

      const data = await response.json();
      if (typeof data?.burnout_score !== 'number') throw new Error('Beklenmeyen yanıt');
      // Kullanıcı bu sırada iptal ettiyse sonucu gösterme.
      if (abortRef.current !== controller) return;
      setResult(data);
    } catch (error) {
      if (abortRef.current !== controller) return;
      console.warn('Tahmin isteği hatası:', error);
      setRequestError(
        timedOut
          ? 'Sunucu zamanında yanıt vermedi. Bağlantınızı kontrol edip tekrar deneyin.'
          : 'Sonuç alınamadı. İnternet bağlantınızı ve tahmin sunucusunun açık olduğunu kontrol edip tekrar deneyin.'
      );
    } finally {
      clearTimeout(timer);
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const clearForm = () => {
    setUndo({ formData, step });
    setFormData(EMPTY_FORM);
    setResult(null);
    goToStep(0);
  };

  const restoreForm = () => {
    if (!undo) return;
    setFormData(undo.formData);
    goToStep(undo.step);
    setUndo(null);
  };

  const focusNext = (key: FieldKey) => {
    const numeric = currentStep.fields.filter((f) => f.type === 'number');
    const next = numeric[numeric.findIndex((f) => f.key === key) + 1];
    if (next) inputRefs.current[next.key]?.focus();
    else if (isLastStep) handlePredict();
    else goNext();
  };

  if (result) {
    const risk = RISK_STYLES[result.risk_level] ?? {
      color: '#14323F',
      icon: 'ℹ',
      title: result.risk_level,
      message: result.risk_label,
    };
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.resultCard} accessibilityLiveRegion="polite">
            <Text style={styles.header} accessibilityRole="header">
              Analiz sonucu
            </Text>
            <View style={[styles.scoreRing, { borderColor: risk.color }]}>
              <Text style={[styles.scoreValue, { color: risk.color }]}>{result.burnout_score}</Text>
              <Text style={styles.hint}>/ 100</Text>
            </View>
            <Text style={[styles.riskLevel, { color: risk.color }]}>
              {risk.icon} {risk.title}
            </Text>
            <Text style={styles.riskLabel}>{risk.message}</Text>
          </View>

          <Text style={styles.disclaimer}>
            Bu sonuç istatistiksel bir tahmindir; tıbbi teşhis veya profesyonel değerlendirme yerine
            geçmez.
          </Text>

          <AppButton label="Yanıtlarıma dön" variant="secondary" onPress={goBack} />
          <AppButton label="Yeni değerlendirme" onPress={clearForm} style={styles.spaced} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {undo ? (
            <View style={styles.infoBox} accessibilityLiveRegion="polite">
              <Text style={styles.infoText}>ℹ Form temizlendi.</Text>
              <AppButton label="Geri al" variant="secondary" onPress={restoreForm} />
            </View>
          ) : null}

          <Text style={styles.stepText}>
            Adım {step + 1} / {STEPS.length} · {filledCount}/{ALL_FIELDS.length} alan dolu
          </Text>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityLabel="Form ilerlemesi"
            accessibilityValue={{ min: 0, max: ALL_FIELDS.length, now: filledCount }}
          >
            <View style={[styles.progressFill, { width: `${(filledCount / ALL_FIELDS.length) * 100}%` }]} />
          </View>

          <Text style={styles.header} accessibilityRole="header">
            {currentStep.title}
          </Text>
          <Text style={styles.subheader}>{currentStep.subtitle} Tüm alanlar zorunludur.</Text>

          {currentStep.fields.map((field) => {
            const error = errors[field.key];
            return (
              <View
                key={field.key}
                style={styles.fieldBlock}
                onLayout={(e) => {
                  fieldY.current[field.key] = e.nativeEvent.layout.y;
                }}
              >
                <Text style={styles.label}>{field.label}</Text>
                {field.type === 'number' ? (
                  <>
                    <Text style={styles.hint}>{field.hint}</Text>
                    <TextInput
                      ref={(node) => {
                        inputRefs.current[field.key] = node;
                      }}
                      style={[
                        styles.input,
                        focused === field.key && styles.inputFocused,
                        !!error && styles.inputError,
                      ]}
                      value={formData[field.key]}
                      onChangeText={(v) => handleChange(field.key, v)}
                      onFocus={() => setFocused(field.key)}
                      onBlur={() => handleBlur(field)}
                      onSubmitEditing={() => focusNext(field.key)}
                      submitBehavior="submit"
                      returnKeyType="next"
                      editable={!loading}
                      keyboardType={field.integer ? 'number-pad' : 'decimal-pad'}
                      accessibilityLabel={`${field.label}. ${field.hint}${error ? `. Hata: ${error}` : ''}`}
                      aria-invalid={!!error}
                    />
                  </>
                ) : (
                  <OptionChips
                    label={field.label}
                    options={field.options}
                    value={formData[field.key]}
                    onChange={(v) => {
                      if (!loading) handleChange(field.key, v);
                    }}
                  />
                )}
                {error ? (
                  <Text style={styles.errorText} accessibilityLiveRegion="polite">
                    ⚠ Hata: {error}
                  </Text>
                ) : null}
              </View>
            );
          })}

          {errorCount > 0 ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorText}>
                ⚠ {errorCount} alanı düzeltin. İlgili alanların altında açıklama var.
              </Text>
            </View>
          ) : null}

          {requestError ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorTitle}>⚠ Tahmin yapılamadı</Text>
              <Text style={styles.errorText}>{requestError}</Text>
              <Text style={styles.hint}>Yanıtlarınız duruyor.</Text>
            </View>
          ) : null}

          {notice ? (
            <View style={styles.infoBox} accessibilityLiveRegion="polite">
              <Text style={styles.infoText}>ℹ {notice}</Text>
            </View>
          ) : null}

          <View style={styles.navRow}>
            {loading ? (
              <AppButton label="İptal" variant="secondary" onPress={cancelRequest} style={styles.navBack} />
            ) : step > 0 ? (
              <AppButton label="Geri" variant="secondary" onPress={goBack} style={styles.navBack} />
            ) : null}

            {isLastStep ? (
              <AppButton
                label={loading ? 'Hesaplanıyor…' : requestError ? 'Tekrar dene' : 'Tahmin et'}
                busy={loading}
                onPress={handlePredict}
                style={styles.navNext}
              />
            ) : (
              <AppButton label="Devam et" onPress={goNext} style={styles.navNext} />
            )}
          </View>

          {filledCount > 0 && !loading ? (
            <AppButton label="Formu temizle" variant="link" onPress={clearForm} style={styles.clear} />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: '#E8F0F4' },
  container: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
  },
  header: { fontSize: 22, fontWeight: '700', color: '#14323F', marginBottom: 4 },
  subheader: { fontSize: 14, color: '#4F616D', marginBottom: 24, lineHeight: 20 },
  stepText: { fontSize: 13, fontWeight: '600', color: '#0F3D4C', marginBottom: 8 },
  progressTrack: {
    height: 8,
    backgroundColor: '#C9D8E0',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 24,
  },
  progressFill: { height: '100%', backgroundColor: '#1F6F7A' },
  fieldBlock: { marginBottom: 28 },
  label: { fontSize: 15, fontWeight: '600', color: '#1C3340', marginBottom: 6 },
  hint: { fontSize: 13, color: '#4F616D', marginBottom: 6 },
  input: {
    minHeight: 52,
    backgroundColor: '#F7FBFC',
    borderWidth: 2,
    borderColor: '#6E8793',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#14323F',
  },
  inputFocused: { borderColor: '#0B5FFF', backgroundColor: '#FFFFFF' },
  inputError: { borderColor: '#A32A1E' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    minWidth: 72,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F7FBFC',
    borderWidth: 2,
    borderColor: '#6E8793',
  },
  chipSelected: { backgroundColor: '#155E68', borderColor: '#155E68' },
  chipText: { fontSize: 14, color: '#1C3340', fontWeight: '600' },
  chipTextSelected: { color: '#FFFFFF' },
  errorText: { fontSize: 14, color: '#8E2319', fontWeight: '600', marginTop: 6, lineHeight: 20 },
  errorTitle: { fontSize: 16, color: '#8E2319', fontWeight: '800' },
  errorBox: {
    backgroundColor: '#FCEDEB',
    borderWidth: 2,
    borderColor: '#A32A1E',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    gap: 4,
  },
  infoBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#F7FBFC',
    borderWidth: 1,
    borderColor: '#6E8793',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  infoText: { flexShrink: 1, fontSize: 14, color: '#1C3340', lineHeight: 20 },
  navRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  navBack: { flex: 1 },
  navNext: { flex: 2 },
  button: {
    minHeight: 52,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  buttonPrimary: { backgroundColor: '#155E68', elevation: 2 },
  buttonPrimaryHover: { backgroundColor: '#0F4A52' },
  buttonSecondary: { borderWidth: 2, borderColor: '#6E8793' },
  buttonHover: { backgroundColor: '#DAE8EE' },
  pressed: { opacity: 0.7 },
  buttonText: { fontSize: 16, fontWeight: '700', color: '#1C3340' },
  buttonTextPrimary: { color: '#FFFFFF' },
  buttonTextLink: { fontSize: 14, textDecorationLine: 'underline' },
  clear: { alignSelf: 'center', marginTop: 32 },
  spaced: { marginTop: 24 },
  resultCard: {
    backgroundColor: '#F7FBFC',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  scoreRing: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  scoreValue: { fontSize: 40, fontWeight: '800' },
  riskLevel: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  riskLabel: { fontSize: 16, color: '#2A4450', textAlign: 'center', lineHeight: 24 },
  disclaimer: {
    fontSize: 13,
    color: '#4F616D',
    textAlign: 'center',
    lineHeight: 19,
    marginVertical: 20,
  },
});
