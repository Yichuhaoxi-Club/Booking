// 张杨北路教室专属：4步文件任务管理与智能空文件/未修改校验模块
(function () {
  const TEMPLATES = {
    pledge: {
      name: "浦东新区工人文化宫场馆使用承诺书.pdf",
      url: "./templates/浦东新区工人文化宫场馆使用承诺书.pdf",
      size: 94458,
      sha256: "b7191137d156c4291f787156f6b407b83fd40a947b010d076d38ed485d6fbd47",
      label: "签字承诺书"
    },
    form: {
      name: "03浦东新区工人文化宫场地使用登记申请表.xlsx",
      url: "./templates/03浦东新区工人文化宫场地使用登记申请表.xlsx",
      size: 10750,
      sha256: "7b5afb1b4bd723dac1cbce1e9b12d4c3c54f3b6afa20d9a7a4818fe549d75442",
      label: "场地使用登记申请表"
    }
  };

  const DRAFT_KEY = "yichu_zy_draft_docs_v1";

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { downloadedPledge: false, downloadedForm: false, pledgeFile: null, formFile: null };
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draftState));
    } catch {}
  }

  // 暂存用户在卡片或弹窗中已通过校验的待提交文件（持久化到本地）
  const draftState = loadDraft();

  async function computeSha256(file) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = await file.arrayBuffer();
        const hashBuf = await window.crypto.subtle.digest("SHA-256", buf);
        return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, "0")).join("");
      }
    } catch {}
    return "";
  }

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("读取文件失败"));
      reader.readAsDataURL(file);
    });
  }

  // 智能校验：空文件、过小文件、或与空白原模板完全一致（未签名/未填写）
  async function validateUploadedFile(file, kind) {
    const tpl = TEMPLATES[kind];
    if (!file || file.size === 0) {
      return { ok: false, reason: `您上传的「${tpl.label}」是 0 字节空文件，请确认已签字/填写后再重新上传。` };
    }
    if (file.size < 512) {
      return { ok: false, reason: `您上传的「${tpl.label}」内容过小（仅 ${file.size} 字节），疑似空白或损坏文件，请重新上传完整文件。` };
    }
    if (file.size > 4 * 1024 * 1024) {
      return { ok: false, reason: `文件过大（超过 4MB），请压缩图片或 PDF 后再上传。` };
    }
    const sha = await computeSha256(file);
    if (sha && sha === tpl.sha256) {
      return {
        ok: false,
        reason: kind === "pledge"
          ? "检测到您上传的是【未签名的空白原版承诺书】，请先打印签字或电子签名后，再重新上传！"
          : "检测到您上传的是【未填写的空白原版申请表】，请先填写完整并保存后，再重新上传！"
      };
    }
    const dataUrl = await readAsDataUrl(file);
    return { ok: true, fileObj: { name: file.name, size: file.size, dataUrl } };
  }

  function triggerDownloadDataUrl(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename || "附件";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  window.ZhangyangDocs = {
    TEMPLATES,
    draftState,
    saveDraft,
    validateUploadedFile,
    triggerDownloadDataUrl
  };
})();
