(function () {
  function pad(n) { return String(n).padStart(2, '0'); }

  window.parseActivityText = function (raw, fallbackYear) {
    const text = String(raw || '').replace(/\r/g, '').trim();
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const result = {};

    // 1. URL
    const urlMatch = text.match(/https?:\/\/[^\s"'<>，。；）\)]+/i);
    if (urlMatch) result.signupUrl = urlMatch[0].replace(/[.,;!?，。；！？]+$/, '');

    // 2. Date (YYYY-MM-DD, YYYY/MM/DD, YYYY年M月D日, M月D日)
    const fullDate = text.match(/(20\d{2})\s*[年\-\/\.]\s*(\d{1,2})\s*[月\-\/\.]\s*(\d{1,2})[日号]?/);
    if (fullDate) {
      result.date = `${fullDate[1]}-${pad(fullDate[2])}-${pad(fullDate[3])}`;
    } else {
      const md = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
      if (md) result.date = `${fallbackYear || 2026}-${pad(md[1])}-${pad(md[2])}`;
    }

    // 3. Time range or single time (supports HH:MM, HH：MM, HH点MM分, HH点)
    const normTime = (h, m) => `${pad(h)}:${pad(m || '00')}`;
    const timeRange = text.match(/(\d{1,2})\s*[:：点时]\s*(\d{1,2})?\s*分?\s*[-~～至—]+\s*(\d{1,2})\s*[:：点时]\s*(\d{1,2})?\s*分?/);
    if (timeRange) {
      result.time = `${normTime(timeRange[1], timeRange[2])}-${normTime(timeRange[3], timeRange[4])}`;
    } else {
      const singleTime = text.match(/(?:时间[:：\s]*)?(\d{1,2})\s*[:：点时]\s*(\d{1,2})?\s*分?/);
      if (singleTime && (singleTime[2] !== undefined || /[:：点时]/.test(singleTime[0]))) {
        result.time = normTime(singleTime[1], singleTime[2]);
      }
    }

    // 4. Labeled fields (strip leading bullets, emojis, or 【】)
    const cleanLine = (l) => l.replace(/^[\s\-•*·📍🕒🎫🔗【\[]+/, '').replace(/^[】\]]\s*/, '');
    const findField = (re) => {
      for (const l of lines) {
        const m = cleanLine(l).match(re);
        if (m && m[1]) return m[1].trim();
      }
      return '';
    };

    result.title = findField(/^(?:活动名称|活动主题|主题|名称|标题|剧目)[:：\s]+(.+)$/);
    if (!result.title) {
      const book = text.match(/《([^》]+)》/);
      result.title = book ? `《${book[1]}》` : (lines[0] || '').slice(0, 40);
    }

    result.location = findField(/^(?:活动地点|地点|地址|场地|剧场|坐标)[:：\s]+(.+)$/);
    if (!result.location) {
      const inlineLoc = text.match(/(?:活动地点|地点|地址|场地|剧场|坐标)[:：\s]+([^\n]+)/);
      if (inlineLoc) result.location = inlineLoc[1].trim();
    }

    const rawPrice = findField(/^(?:活动费用|费用|票价|价格|门票)[:：\s]+(.+)$/);
    const priceSource = rawPrice || text;
    if (/免费|0元/.test(rawPrice || '') || (!rawPrice && /免费/.test(text))) {
      result.price = '免费';
    } else {
      const nums = (priceSource.match(/\d+(?:\.\d+)?/g) || [])
        .map(Number)
        .filter((n) => n > 0 && n < 100000);
      const uniqueNums = [...new Set(nums)].sort((a, b) => a - b);
      if (uniqueNums.length > 1) {
        result.price = `${uniqueNums[0]}元起`;
      } else if (uniqueNums.length === 1) {
        result.price = `${uniqueNums[0]}元`;
      } else if (rawPrice) {
        result.price = rawPrice;
      }
    }

    // 5. Category
    if (/排练|联排|走台|合成/.test(text)) result.category = 'rehearsal';
    else if (/演出|公演|展演|话剧|剧场|售票/.test(text)) result.category = 'drama';
    else if (/工作坊|围读|沙龙|社群|聚会|体验/.test(text)) result.category = 'activity';

    // 6. Summary
    const summaryLabel = text.match(/(?:活动简介|简介|活动介绍|介绍|活动详情|详情|内容)[:：\s]+([\s\S]+)/);
    if (summaryLabel) {
      result.summary = summaryLabel[1].trim();
    } else {
      const descLines = lines.filter((l, idx) => idx > 0 && !/^(?:活动名称|主题|时间|日期|地点|地址|费用|票价|报名|链接)[:：]/.test(l) && !/^https?:\/\//.test(l));
      result.summary = (descLines.join(' ') || text).slice(0, 300);
    }

    return result;
  };
})();
