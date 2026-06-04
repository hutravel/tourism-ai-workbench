"use client";

import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  History,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Trash2,
  WandSparkles,
  X
} from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useState } from "react";

type NewApiConfig = {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
};

type SettingsState = {
  configs: NewApiConfig[];
  copyConfigId: string;
  copyModel: string;
  imageConfigId: string;
  imageModel: string;
};

type ProjectBrief = {
  projectName: string;
  location: string;
  audience: string;
  tone: ToneKey;
  copyCore: string;
};

type ToneKey = "爆款种草" | "攻略清单" | "避坑提醒" | "轻奢高级" | "企业方案";
type ImageTypeKey = "小红书封面图" | "海报图" | "攻略图" | "活动场景图" | "行程氛围图" | "朋友圈宣传图";

type CopyResult = {
  title: string;
  body: string;
  tags: string[];
};

type GeneratedImage = {
  id: string;
  src: string;
  mimeType: string;
  type: ImageTypeKey;
};

type HistoryRecord = {
  id: string;
  createdAt: string;
  settings: {
    copyConfigName: string;
    copyBaseUrl: string;
    copyModel: string;
    imageConfigName: string;
    imageBaseUrl: string;
    imageModel: string;
  };
  project: ProjectBrief;
  copyTweak: string;
  imageTweak: string;
  imageType: ImageTypeKey;
  copy: CopyResult | null;
  images: GeneratedImage[];
};

const SETTINGS_KEY = "tourism_ops_ai_settings_v3";
const DRAFT_KEY = "tourism_ops_ai_draft_v3";
const DB_NAME = "tourism_ops_ai_history";
const STORE_NAME = "records";

const toneCoreMap: Record<ToneKey, string> = {
  爆款种草:
    "双月湾两天一夜公司团建，核心玩法包含游艇出海、摩托艇、海边烧烤、烟花晚会、沙滩拓展和别墅轰趴。重点突出海边放松、团队互动、拍照氛围和行程省心。",
  攻略清单:
    "围绕双月湾两天一夜团建做可复制攻略，讲清适合人数、行程节奏、活动组合、拍照时间、预算感和执行注意点。",
  避坑提醒:
    "围绕天气、交通、活动顺序、预算、拍照时间、物料准备做提醒，语气专业但不焦虑，突出省心和执行细节。",
  轻奢高级:
    "强调海景、游艇、别墅、餐食、私密感和拍照氛围，语气克制高级，适合预算稍高的企业团建或客户招待。",
  企业方案:
    "突出团队破冰、协作、员工体验、行政执行效率和老板关心的预算可控，表达像一份可交付的团建方案。"
};

const imageTypePrompts: Record<ImageTypeKey, string> = {
  小红书封面图: "竖版小红书封面构图，主体明确，远景和活动氛围兼具，适合吸引点击；不要出现文字。",
  海报图: "商业宣传海报感，画面完整、有品质，主体活动和目的地清晰；不要出现文字。",
  攻略图: "偏攻略内容配图，展示路线、目的地和活动组合的真实感；不要文字和图标。",
  活动场景图: "强调团队正在参与活动的现场感，如出海、沙滩、烧烤、拓展互动，人物自然真实。",
  行程氛围图: "突出两天一夜行程节奏和度假氛围，可包含日落、海边、别墅、餐食、路途感。",
  朋友圈宣传图: "适合朋友圈宣传的生活方式图片，亲近、明亮、真实，商业感弱一些。"
};

const defaultProject: ProjectBrief = {
  projectName: "双月湾两天一夜团建",
  location: "惠州双月湾",
  audience: "公司团建",
  tone: "爆款种草",
  copyCore: toneCoreMap.爆款种草
};

function createConfig(index = 1): NewApiConfig {
  return {
    id: crypto.randomUUID(),
    name: `New API ${index}`,
    baseUrl: "",
    apiKey: "",
    models: []
  };
}

function createDefaultSettings(): SettingsState {
  const first = createConfig(1);
  return {
    configs: [first],
    copyConfigId: first.id,
    copyModel: "",
    imageConfigId: first.id,
    imageModel: ""
  };
}

export default function Page() {
  const [settings, setSettings] = useState<SettingsState>(() => createDefaultSettings());
  const [project, setProject] = useState<ProjectBrief>(defaultProject);
  const [copyTweak, setCopyTweak] = useState("标题更口语化，正文更像真实运营写的小红书笔记。");
  const [imageTweak, setImageTweak] = useState("真实旅拍质感，明亮自然光，不要文字、水印、logo。");
  const [imageType, setImageType] = useState<ImageTypeKey>("小红书封面图");
  const [copy, setCopy] = useState<CopyResult | null>(null);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [imageCount, setImageCount] = useState("1");
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [loadingConfigId, setLoadingConfigId] = useState<string | null>(null);
  const [loadingCopy, setLoadingCopy] = useState(false);
  const [loadingImages, setLoadingImages] = useState(false);
  const [isSaved, setIsSaved] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const copyConfig = getConfig(settings, settings.copyConfigId);
  const imageConfig = getConfig(settings, settings.imageConfigId);
  const hasResult = Boolean(copy || images.length);

  const copyModelOptions = useMemo(() => {
    const models = copyConfig?.models || [];
    const preferred = models.filter((model) => !/image|dall|draw|flux|sd|midjourney/i.test(model));
    return preferred.length ? preferred : models;
  }, [copyConfig]);

  const imageModelOptions = useMemo(() => {
    const models = imageConfig?.models || [];
    const preferred = models.filter((model) => /image|dall|draw|flux|sd|midjourney|gpt-image/i.test(model));
    return preferred.length ? preferred : models;
  }, [imageConfig]);

  useEffect(() => {
    const savedSettings = readLocal<SettingsState>(SETTINGS_KEY);
    const savedDraft = readLocal<{
      project: ProjectBrief;
      copyTweak: string;
      imageTweak: string;
      imageType: ImageTypeKey;
      imageCount: string;
    }>(DRAFT_KEY);

    if (savedSettings?.configs?.length) {
      setSettings(savedSettings);
    }
    if (savedDraft) {
      setProject({ ...defaultProject, ...savedDraft.project });
      setCopyTweak(savedDraft.copyTweak || "");
      setImageTweak(savedDraft.imageTweak || "");
      setImageType(savedDraft.imageType || "小红书封面图");
      setImageCount(savedDraft.imageCount || "1");
    }

    loadHistory().then(setHistory).catch(() => showToast("error", "历史记录读取失败"));
  }, []);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ project, copyTweak, imageTweak, imageType, imageCount }));
  }, [project, copyTweak, imageTweak, imageType, imageCount]);

  function updateProject(patch: Partial<ProjectBrief>) {
    setProject((current) => ({ ...current, ...patch }));
    setIsSaved(false);
  }

  function applyTone(tone: ToneKey) {
    setProject((current) => ({ ...current, tone, copyCore: toneCoreMap[tone] }));
    setIsSaved(false);
  }

  function updateConfig(id: string, patch: Partial<NewApiConfig>) {
    setSettings((current) => ({
      ...current,
      configs: current.configs.map((config) => (config.id === id ? { ...config, ...patch } : config))
    }));
  }

  function addConfig() {
    setSettings((current) => {
      const next = createConfig(current.configs.length + 1);
      return { ...current, configs: [...current.configs, next] };
    });
  }

  function removeConfig(id: string) {
    setSettings((current) => {
      if (current.configs.length <= 1) return current;
      const configs = current.configs.filter((config) => config.id !== id);
      const fallback = configs[0];
      return {
        ...current,
        configs,
        copyConfigId: current.copyConfigId === id ? fallback.id : current.copyConfigId,
        imageConfigId: current.imageConfigId === id ? fallback.id : current.imageConfigId,
        copyModel: current.copyConfigId === id ? "" : current.copyModel,
        imageModel: current.imageConfigId === id ? "" : current.imageModel
      };
    });
  }

  async function fetchModels(configId: string) {
    const config = settings.configs.find((item) => item.id === configId);
    if (!config) return;
    if (!config.baseUrl.trim()) {
      showToast("error", "请填写 baseUrl");
      return;
    }
    if (!config.apiKey.trim()) {
      showToast("error", "请填写 API Key");
      return;
    }

    setLoadingConfigId(configId);
    try {
      const response = await fetch(buildApiUrl(config.baseUrl, "/models"), {
        headers: { Authorization: `Bearer ${config.apiKey}` }
      });
      if (!response.ok) throw new Error(await readError(response));

      const data = await response.json();
      const modelIds: string[] = Array.isArray(data?.data)
        ? data.data
            .map((item: { id?: string }) => item.id)
            .filter((id: unknown): id is string => typeof id === "string" && id.length > 0)
        : [];

      if (!modelIds.length) throw new Error("模型列表为空，可以手动输入模型名继续使用。");
      updateConfig(configId, { models: modelIds });
      showToast("success", `${config.name} 已拉取 ${modelIds.length} 个模型`);
    } catch (error) {
      showToast("error", getErrorMessage(error));
    } finally {
      setLoadingConfigId(null);
    }
  }

  function selectCopyConfig(id: string) {
    setSettings((current) => ({ ...current, copyConfigId: id, copyModel: "" }));
    setIsSaved(false);
  }

  function selectImageConfig(id: string) {
    setSettings((current) => ({ ...current, imageConfigId: id, imageModel: "" }));
    setIsSaved(false);
  }

  async function generateCopy() {
    if (!copyConfig || !validateConfig(copyConfig, "文案")) return;
    if (!settings.copyModel.trim()) {
      showToast("error", "请先选择或输入文案模型");
      return;
    }

    setLoadingCopy(true);
    try {
      const response = await fetch(buildApiUrl(copyConfig.baseUrl, "/chat/completions"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${copyConfig.apiKey}`
        },
        body: JSON.stringify({
          model: settings.copyModel.trim(),
          temperature: 0.85,
          max_tokens: 1400,
          messages: [
            {
              role: "system",
              content:
                "你是旅游和团建行业的小红书运营。只返回 JSON，不要 Markdown。JSON 格式：{\"title\":\"\",\"body\":\"\",\"tags\":[\"\"]}。正文自然、具体、可直接复制发布。"
            },
            { role: "user", content: buildCopyPrompt(project, copyTweak) }
          ]
        })
      });

      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content || "";
      setCopy(parseCopyResult(content));
      setIsSaved(false);
      showToast("success", "文案已生成，满意后记得保存");
    } catch (error) {
      showToast("error", getErrorMessage(error));
    } finally {
      setLoadingCopy(false);
    }
  }

  async function generateImages() {
    if (!imageConfig || !validateConfig(imageConfig, "图片")) return;
    if (!settings.imageModel.trim()) {
      showToast("error", "请先选择或输入图片模型");
      return;
    }

    setLoadingImages(true);
    try {
      const payload = {
        model: settings.imageModel.trim(),
        prompt: buildImagePrompt(project, imageType, imageTweak),
        n: Number(imageCount),
        size: "1024x1536",
        response_format: "b64_json"
      };

      let response = await requestImages(payload);
      if (!response.ok) {
        const firstError = await readError(response);
        if (/response_format|unsupported|不支持|invalid/i.test(firstError)) {
          const fallbackPayload: Record<string, unknown> = { ...payload };
          delete fallbackPayload.response_format;
          response = await requestImages(fallbackPayload);
        } else {
          throw new Error(firstError);
        }
      }

      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json();
      const nextImages = parseImages(data, imageType);
      if (!nextImages.length) throw new Error("图片接口没有返回可展示的图片，请检查图片模型或中转站兼容性。");

      setImages(nextImages);
      setIsSaved(false);
      showToast("success", `已生成 ${nextImages.length} 张${imageType}`);
    } catch (error) {
      showToast("error", getErrorMessage(error));
    } finally {
      setLoadingImages(false);
    }
  }

  async function requestImages(payload: Record<string, unknown>) {
    if (!imageConfig) throw new Error("未选择图片 New API");
    return fetch(buildApiUrl(imageConfig.baseUrl, "/images/generations"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${imageConfig.apiKey}`
      },
      body: JSON.stringify(payload)
    });
  }

  async function saveCurrentRecord() {
    if (!hasResult) {
      showToast("error", "当前还没有可保存的图文结果");
      return;
    }

    const record: HistoryRecord = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      settings: {
        copyConfigName: copyConfig?.name || "未选择",
        copyBaseUrl: copyConfig?.baseUrl || "",
        copyModel: settings.copyModel,
        imageConfigName: imageConfig?.name || "未选择",
        imageBaseUrl: imageConfig?.baseUrl || "",
        imageModel: settings.imageModel
      },
      project,
      copyTweak,
      imageTweak,
      imageType,
      copy,
      images
    };

    await putHistory(record);
    setHistory((current) => [record, ...current].slice(0, 40));
    setIsSaved(true);
    showToast("success", "已保存到历史记录");
  }

  async function removeHistory(id: string) {
    await deleteHistory(id);
    setHistory((items) => items.filter((item) => item.id !== id));
    showToast("success", "历史记录已删除");
  }

  function restoreRecord(record: HistoryRecord) {
    setProject({ ...defaultProject, ...record.project });
    setCopyTweak(record.copyTweak);
    setImageTweak(record.imageTweak);
    setImageType(record.imageType || "小红书封面图");
    setCopy(record.copy);
    setImages((record.images || []).map((image) => ({ ...image, type: image.type || record.imageType || "小红书封面图" })));
    setIsSaved(true);
    showToast("success", "已恢复历史记录");
  }

  function validateConfig(config: NewApiConfig, label: string) {
    if (!config.baseUrl.trim()) {
      showToast("error", `请先在接口配置中填写${label} New API baseUrl`);
      return false;
    }
    if (!config.apiKey.trim()) {
      showToast("error", `请先在接口配置中填写${label} New API API Key`);
      return false;
    }
    return true;
  }

  function showToast(type: "success" | "error", message: string) {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3200);
  }

  async function handleCopyText(text: string, label = "内容") {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", `${label}已复制`);
    } catch {
      showToast("error", "复制失败，请检查浏览器剪贴板权限");
    }
  }

  return (
    <main className="min-h-screen bg-[#edf3f8] text-foreground">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950 text-white shadow-lg">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-4 px-4 py-4 lg:flex-row lg:items-center lg:justify-between lg:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-cyan-300">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-200">
                <WandSparkles className="h-4 w-4" />
              </span>
              New API 内容生产台
              <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-bold text-slate-300">
                {settings.configs.length} 个接口配置
              </span>
            </div>
            <h1 className="mt-2 truncate text-2xl font-bold tracking-normal">{project.projectName || "AI 旅游团建图文生成工作台"}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DarkBadge><FileText className="h-3.5 w-3.5" />{copyConfig?.name || "未选文案配置"} / {settings.copyModel || "未选模型"}</DarkBadge>
            <DarkBadge><ImageIcon className="h-3.5 w-3.5" />{imageConfig?.name || "未选图片配置"} / {settings.imageModel || "未选模型"}</DarkBadge>
            <DarkBadge>{isSaved ? "已保存" : "未保存"}</DarkBadge>
            <Button onClick={() => setSettingsOpen(true)} variant="secondaryDark">
              <Settings className="h-4 w-4" />
              接口配置
            </Button>
            <Button onClick={saveCurrentRecord} disabled={!hasResult} variant="accent">
              <Save className="h-4 w-4" />
              保存当前方案
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1680px] gap-4 px-4 py-4 xl:grid-cols-[390px_minmax(0,1fr)_340px] lg:px-6">
        <ProjectPanel project={project} onProjectChange={updateProject} onToneChange={applyTone} />
        <ResultPanel
          configs={settings.configs}
          copyConfigId={settings.copyConfigId}
          imageConfigId={settings.imageConfigId}
          copyModel={settings.copyModel}
          imageModel={settings.imageModel}
          copyModelOptions={copyModelOptions}
          imageModelOptions={imageModelOptions}
          copy={copy}
          images={images}
          copyTweak={copyTweak}
          imageTweak={imageTweak}
          imageType={imageType}
          imageCount={imageCount}
          loadingCopy={loadingCopy}
          loadingImages={loadingImages}
          onCopyConfigChange={selectCopyConfig}
          onImageConfigChange={selectImageConfig}
          onCopyModelChange={(value) => {
            setSettings((current) => ({ ...current, copyModel: value }));
            setIsSaved(false);
          }}
          onImageModelChange={(value) => {
            setSettings((current) => ({ ...current, imageModel: value }));
            setIsSaved(false);
          }}
          onCopyTweakChange={(value) => {
            setCopyTweak(value);
            setIsSaved(false);
          }}
          onImageTweakChange={(value) => {
            setImageTweak(value);
            setIsSaved(false);
          }}
          onImageTypeChange={(value) => {
            setImageType(value);
            setIsSaved(false);
          }}
          onImageCountChange={setImageCount}
          onGenerateCopy={generateCopy}
          onGenerateImages={generateImages}
          onCopyText={handleCopyText}
          onDownloadImage={(image, index) => downloadImage(image, `${project.projectName || "generated"}-${image.type}-${index + 1}`)}
        />
        <aside className="space-y-4">
          <WorkflowPanel isSaved={isSaved} imageType={imageType} copyConfig={copyConfig} imageConfig={imageConfig} />
          <HistoryPanel history={history} onRestore={restoreRecord} onRemove={removeHistory} />
        </aside>
      </div>

      {settingsOpen && (
        <ConfigDialog
          configs={settings.configs}
          loadingConfigId={loadingConfigId}
          onClose={() => setSettingsOpen(false)}
          onAdd={addConfig}
          onRemove={removeConfig}
          onChange={updateConfig}
          onFetchModels={fetchModels}
        />
      )}

      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-xl"
        >
          {toast.type === "error" ? <AlertCircle className="mt-0.5 h-4 w-4 text-red-600" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />}
          <span className="leading-6 text-slate-800">{toast.message}</span>
        </div>
      )}
    </main>
  );
}

function ProjectPanel({
  project,
  onProjectChange,
  onToneChange
}: {
  project: ProjectBrief;
  onProjectChange: (patch: Partial<ProjectBrief>) => void;
  onToneChange: (tone: ToneKey) => void;
}) {
  return (
    <Panel title="项目资料与文案核心" icon={<FileText className="h-4 w-4" />} accent="cyan">
      <div className="rounded-xl border border-cyan-100 bg-cyan-50 px-3 py-2 text-xs font-semibold leading-5 text-cyan-900">
        内容风格决定整体基调，文案核心承载行程、卖点、限制条件和你想让模型记住的细节。
      </div>
      <Field label="项目名称">
        <Input value={project.projectName} onChange={(value) => onProjectChange({ projectName: value })} />
      </Field>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-1">
        <Field label="地点">
          <Input value={project.location} onChange={(value) => onProjectChange({ location: value })} />
        </Field>
        <Field label="目标人群">
          <Input value={project.audience} onChange={(value) => onProjectChange({ audience: value })} />
        </Field>
      </div>
      <Field label="内容风格">
        <Select value={project.tone} onChange={(value) => onToneChange(value as ToneKey)}>
          {Object.keys(toneCoreMap).map((tone) => (
            <option key={tone}>{tone}</option>
          ))}
        </Select>
      </Field>
      <Field label="文案核心">
        <Textarea value={project.copyCore} onChange={(value) => onProjectChange({ copyCore: value })} rows={8} />
      </Field>
    </Panel>
  );
}

function ResultPanel({
  configs,
  copyConfigId,
  imageConfigId,
  copyModel,
  imageModel,
  copyModelOptions,
  imageModelOptions,
  copy,
  images,
  copyTweak,
  imageTweak,
  imageType,
  imageCount,
  loadingCopy,
  loadingImages,
  onCopyConfigChange,
  onImageConfigChange,
  onCopyModelChange,
  onImageModelChange,
  onCopyTweakChange,
  onImageTweakChange,
  onImageTypeChange,
  onImageCountChange,
  onGenerateCopy,
  onGenerateImages,
  onCopyText,
  onDownloadImage
}: {
  configs: NewApiConfig[];
  copyConfigId: string;
  imageConfigId: string;
  copyModel: string;
  imageModel: string;
  copyModelOptions: string[];
  imageModelOptions: string[];
  copy: CopyResult | null;
  images: GeneratedImage[];
  copyTweak: string;
  imageTweak: string;
  imageType: ImageTypeKey;
  imageCount: string;
  loadingCopy: boolean;
  loadingImages: boolean;
  onCopyConfigChange: (id: string) => void;
  onImageConfigChange: (id: string) => void;
  onCopyModelChange: (value: string) => void;
  onImageModelChange: (value: string) => void;
  onCopyTweakChange: (value: string) => void;
  onImageTweakChange: (value: string) => void;
  onImageTypeChange: (value: ImageTypeKey) => void;
  onImageCountChange: (value: string) => void;
  onGenerateCopy: () => void;
  onGenerateImages: () => void;
  onCopyText: (text: string, label?: string) => void;
  onDownloadImage: (image: GeneratedImage, index: number) => void;
}) {
  return (
    <section className="space-y-4">
      <Panel title="文案生成" icon={<FileText className="h-4 w-4" />} accent="blue">
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-blue-950">文案通道</div>
              <div className="mt-1 text-xs text-blue-800">选择用于标题、正文和标签的 New API 与模型。</div>
            </div>
            <Badge>Chat Completions</Badge>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <Field label="New API">
              <Select value={copyConfigId} onChange={onCopyConfigChange}>
                {configs.map((config) => (
                  <option key={config.id} value={config.id}>
                    {config.name}
                  </option>
                ))}
              </Select>
            </Field>
            <ModelPicker value={copyModel} options={copyModelOptions} onChange={onCopyModelChange} />
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
          <Field label="文案微调提示词">
            <Textarea value={copyTweak} onChange={onCopyTweakChange} rows={3} />
          </Field>
          <div className="flex items-end">
            <Button onClick={onGenerateCopy} disabled={loadingCopy} variant="primary" className="w-full lg:w-[160px]">
              {loadingCopy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {copy ? "换一换" : "生成文案"}
            </Button>
          </div>
        </div>
        <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          {loadingCopy && <CopySkeleton />}
          {!loadingCopy && !copy && <EmptyState title="还没有文案" description="选择配置和模型后生成。生成不会自动进入历史，需要手动保存。" />}
          {!loadingCopy && copy && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl font-bold leading-8 text-slate-950">{copy.title}</h2>
                <IconButton label="复制标题" onClick={() => onCopyText(copy.title, "标题")} />
              </div>
              <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{copy.body}</p>
              <div className="flex flex-wrap gap-2">
                {copy.tags.map((tag) => (
                  <Badge key={tag}>#{tag.replace(/^#/, "")}</Badge>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Button onClick={() => onCopyText(copy.body, "正文")} variant="secondary">
                  <Copy className="h-4 w-4" />
                  复制正文
                </Button>
                <Button onClick={() => onCopyText(copy.tags.map((tag) => `#${tag.replace(/^#/, "")}`).join(" "), "标签")} variant="secondary">
                  <Copy className="h-4 w-4" />
                  复制标签
                </Button>
                <Button onClick={() => onCopyText(formatCopy(copy), "整组文案")} variant="primary">
                  <Copy className="h-4 w-4" />
                  复制整组
                </Button>
              </div>
            </div>
          )}
        </article>
      </Panel>

      <Panel title="图片生成" icon={<ImageIcon className="h-4 w-4" />} accent="orange">
        <div className="rounded-xl border border-orange-100 bg-orange-50/70 p-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-orange-950">图片通道</div>
              <div className="mt-1 text-xs text-orange-800">可选择另一份 New API 配置，用图片模型独立生成素材。</div>
            </div>
            <Badge>Images Generations</Badge>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <Field label="New API">
              <Select value={imageConfigId} onChange={onImageConfigChange}>
                {configs.map((config) => (
                  <option key={config.id} value={config.id}>
                    {config.name}
                  </option>
                ))}
              </Select>
            </Field>
            <ModelPicker value={imageModel} options={imageModelOptions} onChange={onImageModelChange} />
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-[1fr_160px_110px]">
          <Field label="图片微调提示词">
            <Textarea value={imageTweak} onChange={onImageTweakChange} rows={3} />
          </Field>
          <Field label="图片类型">
            <Select value={imageType} onChange={(value) => onImageTypeChange(value as ImageTypeKey)}>
              {Object.keys(imageTypePrompts).map((type) => (
                <option key={type}>{type}</option>
              ))}
            </Select>
          </Field>
          <Field label="数量">
            <Select value={imageCount} onChange={onImageCountChange}>
              <option value="1">1 张</option>
              <option value="2">2 张</option>
              <option value="4">4 张</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-3 lg:grid-cols-[1fr_180px]">
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold leading-5 text-slate-600">
            图片 prompt 会综合项目资料、文案核心、内容风格和图片类型生成，且明确要求不叠加文字。
          </div>
          <Button onClick={onGenerateImages} disabled={loadingImages} variant="accent" className="w-full">
            {loadingImages ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {images.length ? "重新生成" : "生成图片"}
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {loadingImages && <ImageSkeleton count={Number(imageCount)} />}
          {!loadingImages && images.length === 0 && <EmptyState title="还没有图片" description="图片 prompt 会根据项目资料、文案核心和图片类型生成。" />}
          {!loadingImages &&
            images.map((image, index) => (
              <article key={image.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.src} alt={`${image.type} ${index + 1}`} className="aspect-[2/3] w-full bg-slate-100 object-cover" loading="lazy" />
                <div className="flex items-center justify-between gap-2 p-3">
                  <Badge>{image.type}</Badge>
                  <Button onClick={() => onDownloadImage(image, index)} variant="secondary">
                    <Download className="h-4 w-4" />
                    下载
                  </Button>
                </div>
              </article>
            ))}
        </div>
      </Panel>
    </section>
  );
}

function WorkflowPanel({
  isSaved,
  imageType,
  copyConfig,
  imageConfig
}: {
  isSaved: boolean;
  imageType: ImageTypeKey;
  copyConfig?: NewApiConfig;
  imageConfig?: NewApiConfig;
}) {
  return (
    <Panel title="生产状态" icon={<Sparkles className="h-4 w-4" />} accent="slate">
      <div className="grid gap-2 text-sm">
        <InfoRow label="保存状态" value={isSaved ? "已保存到历史" : "有未保存内容"} />
        <InfoRow label="文案来源" value={copyConfig?.name || "未选择"} />
        <InfoRow label="图片来源" value={imageConfig?.name || "未选择"} />
        <InfoRow label="图片类型" value={imageType} />
      </div>
    </Panel>
  );
}

function ConfigDialog({
  configs,
  loadingConfigId,
  onClose,
  onAdd,
  onRemove,
  onChange,
  onFetchModels
}: {
  configs: NewApiConfig[];
  loadingConfigId: string | null;
  onClose: () => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onChange: (id: string, patch: Partial<NewApiConfig>) => void;
  onFetchModels: (id: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <section className="max-h-[88vh] w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-5 py-4 text-white">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <KeyRound className="h-4 w-4" />
              接口资产库
            </div>
            <h2 className="mt-1 text-lg font-bold">New API 配置</h2>
            <p className="mt-1 text-sm text-slate-300">维护多份中转站配置，文案和图片模块可分别选择其中一份。</p>
          </div>
          <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-slate-800" onClick={onClose} aria-label="关闭">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[calc(88vh-92px)] space-y-4 overflow-auto bg-slate-50 p-5">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-sm font-bold text-slate-950">{configs.length} 份 New API</div>
              <div className="mt-1 text-xs leading-5 text-muted">同一份配置可同时给文案或图片使用，也可以给两个模块分别指定不同中转站。</div>
            </div>
            <Button onClick={onAdd} variant="primary">
              <Plus className="h-4 w-4" />
              新增配置
            </Button>
          </div>
          {configs.map((config) => (
            <article key={config.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-soft">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <KeyRound className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-950">{config.name || "未命名配置"}</div>
                    <div className="mt-1 truncate text-xs text-muted">{config.baseUrl || "尚未填写 baseUrl"}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={configs.length <= 1}
                  onClick={() => onRemove(config.id)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:text-slate-300"
                >
                  <Trash2 className="h-4 w-4" />
                  删除
                </button>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <Field label="配置名称">
                  <Input value={config.name} onChange={(value) => onChange(config.id, { name: value })} />
                </Field>
                <Field label="baseUrl">
                  <Input value={config.baseUrl} onChange={(value) => onChange(config.id, { baseUrl: value })} placeholder="https://api.example.com/v1" />
                </Field>
                <Field label="API Key">
                  <Input value={config.apiKey} onChange={(value) => onChange(config.id, { apiKey: value })} type="password" placeholder="sk-..." />
                </Field>
                <div className="grid content-end gap-2">
                  <Button onClick={() => onFetchModels(config.id)} disabled={loadingConfigId === config.id} variant="primary">
                    {loadingConfigId === config.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    拉取模型
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {config.models.length ? config.models.slice(0, 12).map((model) => <Badge key={model}>{model}</Badge>) : <Badge>暂无模型</Badge>}
                {config.models.length > 12 && <Badge>+{config.models.length - 12}</Badge>}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function HistoryPanel({
  history,
  onRestore,
  onRemove
}: {
  history: HistoryRecord[];
  onRestore: (record: HistoryRecord) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <Panel title="历史记录" icon={<History className="h-4 w-4" />} accent="slate">
      <div className="max-h-[520px] space-y-3 overflow-auto pr-1 scrollbar-thin">
        {history.length === 0 && <EmptyState title="暂无历史" description="只有点击保存后，当前方案才会出现在这里。" />}
        {history.map((record) => (
          <article key={record.id} className="rounded-xl border border-slate-200 bg-white p-3">
            <button type="button" className="block w-full text-left" onClick={() => onRestore(record)}>
              <div className="text-sm font-bold text-slate-950">{record.project.projectName || "未命名项目"}</div>
              <div className="mt-1 text-xs text-muted">{formatDate(record.createdAt)}</div>
              <div className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">{record.copy?.title || record.imageType}</div>
            </button>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Badge>{record.images.length} 图</Badge>
              <button
                type="button"
                onClick={() => onRemove(record.id)}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                删除
              </button>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}

function Panel({
  title,
  icon,
  action,
  accent = "blue",
  children
}: {
  title: string;
  icon: React.ReactNode;
  action?: React.ReactNode;
  accent?: "blue" | "cyan" | "orange" | "slate";
  children: React.ReactNode;
}) {
  const accentClass = {
    blue: "border-t-blue-600",
    cyan: "border-t-cyan-500",
    orange: "border-t-orange-500",
    slate: "border-t-slate-700"
  }[accent];

  return (
    <section className={`rounded-xl border border-slate-200 border-t-4 ${accentClass} bg-white shadow-soft`}>
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 px-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
          {icon}
          {title}
        </div>
        {action}
      </div>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`grid gap-1.5 text-sm font-semibold text-slate-700 ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function Input({ value, onChange, placeholder, type = "text" }: { value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  return (
    <input
      className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 placeholder:text-slate-400"
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function Textarea({ value, onChange, rows }: { value: string; onChange: (value: string) => void; rows: number }) {
  return (
    <textarea
      className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-950 placeholder:text-slate-400"
      value={value}
      rows={rows}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function Select({ value, onChange, children }: { value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return (
    <select className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950" value={value} onChange={(event) => onChange(event.target.value)}>
      {children}
    </select>
  );
}

function ModelPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <Field label="模型">
      <Input value={value} onChange={onChange} placeholder="可手动输入模型名" />
      {options.length > 0 && (
        <Select value={value && options.includes(value) ? value : ""} onChange={onChange}>
          <option value="">从已拉取模型中选择</option>
          {options.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

function Button({
  children,
  onClick,
  disabled,
  variant = "secondary",
  className = ""
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "accent" | "secondaryDark";
  className?: string;
}) {
  const variants = {
    primary: "bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-300",
    secondary: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:text-slate-400",
    accent: "bg-orange-500 text-white hover:bg-orange-600 disabled:bg-slate-300",
    secondaryDark: "border border-slate-700 bg-slate-900 text-white hover:bg-slate-800 disabled:text-slate-500"
  };

  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold transition ${variants[variant]} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex min-h-7 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700">{children}</span>;
}

function DarkBadge({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex min-h-8 items-center rounded-full border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-100">{children}</span>;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
      <span className="text-muted">{label}</span>
      <span className="text-right font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
      <div className="text-sm font-bold text-slate-800">{title}</div>
      <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
    </div>
  );
}

function IconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
      <Copy className="h-4 w-4" />
    </button>
  );
}

function ImageSkeleton({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="aspect-[2/3] animate-pulse rounded-xl bg-slate-200" />
      ))}
    </>
  );
}

function CopySkeleton() {
  return (
    <div className="space-y-3">
      <div className="h-6 w-3/4 animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
    </div>
  );
}

function getConfig(settings: SettingsState, id: string) {
  return settings.configs.find((config) => config.id === id) || settings.configs[0];
}

function buildCopyPrompt(project: ProjectBrief, tweak: string) {
  return [
    `项目名称：${project.projectName}`,
    `地点：${project.location}`,
    `目标人群：${project.audience}`,
    `内容风格：${project.tone}`,
    `文案核心：${project.copyCore}`,
    `微调要求：${tweak || "无"}`,
    "请根据文案核心自行推断合适的活动安排、玩法细节和表达重点，生成 1 组小红书文案，包含标题、正文、标签。标签 5-8 个。正文不要过度 AI 腔，不要夸张承诺。"
  ].join("\n");
}

function buildImagePrompt(project: ProjectBrief, imageType: ImageTypeKey, tweak: string) {
  return [
    "生成一张适合旅游/团建运营使用的图片。",
    "不要出现任何文字、logo、水印、二维码、UI 边框、海报排版文字。",
    `图片类型：${imageType}`,
    `类型要求：${imageTypePrompts[imageType]}`,
    `项目名称：${project.projectName}`,
    `地点：${project.location}`,
    `目标人群：${project.audience}`,
    `内容风格：${project.tone}`,
    `文案核心：${project.copyCore}`,
    `补充要求：${tweak || "根据项目资料自行推断合适的旅游/团建场景，真实自然、明亮、可直接作为小红书配图"}`
  ].join("\n");
}

function parseCopyResult(content: string): CopyResult {
  const jsonText = content.match(/\{[\s\S]*\}/)?.[0] || content;
  try {
    const parsed = JSON.parse(jsonText);
    return {
      title: String(parsed.title || "未命名标题"),
      body: String(parsed.body || content),
      tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : []
    };
  } catch {
    const lines = content.split("\n").map((line) => line.trim()).filter(Boolean);
    return {
      title: lines[0]?.replace(/^标题[:：]/, "") || "生成文案",
      body: lines.slice(1).join("\n") || content,
      tags: Array.from(content.matchAll(/#[\p{L}\p{N}_-]+/gu)).map((match) => match[0].replace(/^#/, ""))
    };
  }
}

function parseImages(data: { data?: Array<{ b64_json?: string; url?: string }> }, imageType: ImageTypeKey): GeneratedImage[] {
  if (!Array.isArray(data?.data)) return [];
  return data.data
    .map((item) => {
      if (item.b64_json) {
        return {
          id: crypto.randomUUID(),
          src: item.b64_json.startsWith("data:") ? item.b64_json : `data:image/png;base64,${item.b64_json}`,
          mimeType: "image/png",
          type: imageType
        };
      }
      if (item.url) {
        return { id: crypto.randomUUID(), src: item.url, mimeType: "image/png", type: imageType };
      }
      return null;
    })
    .filter((image): image is GeneratedImage => image !== null);
}

function buildApiUrl(baseUrl: string, path: string) {
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  const apiRoot = normalized.endsWith("/v1") ? normalized : `${normalized}/v1`;
  return `${apiRoot}${path}`;
}

async function readError(response: Response) {
  const text = await response.text();
  try {
    const data = JSON.parse(text);
    return data?.error?.message || data?.message || text || `请求失败：${response.status}`;
  } catch {
    return text || `请求失败：${response.status}`;
  }
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function formatCopy(copy: CopyResult) {
  return `${copy.title}\n\n${copy.body}\n\n${copy.tags.map((tag) => `#${tag.replace(/^#/, "")}`).join(" ")}`;
}

function downloadImage(image: GeneratedImage, name: string) {
  const link = document.createElement("a");
  link.href = image.src;
  link.download = `${name}.png`;
  link.target = "_blank";
  link.click();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putHistory(record: HistoryRecord) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function loadHistory(): Promise<HistoryRecord[]> {
  const db = await openDb();
  const records = await new Promise<HistoryRecord[]>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result as HistoryRecord[]);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40);
}

async function deleteHistory(id: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
