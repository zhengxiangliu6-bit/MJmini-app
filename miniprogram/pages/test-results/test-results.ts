// pages/test-results/test-results.ts
const app = getApp<IAppOption>();

// 【新增】定义一个映射关系，将API的键名转换为中文名
const ITEM_MAP: { [key: string]: string } = {
  C: '质控线',
  T1: '牛奶', 
  T2: '鸡蛋',
  T3: '大豆',
  T4: '小麦',
};
// 【新增】定义等级对应的颜色和文本
const LEVEL_MAP = [
  { text: '0级', color: '#22c55e' }, // Green
  { text: '1级', color: '#eab308' }, // Yellow
  { text: '2级', color: '#f97316' }, // Orange
  { text: '3级', color: '#ef4444' }, // Red
];


Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    recordId: null as number | null,
    // 【核心】用一个变量控制整个页面的状态
    pageStatus: 'processing', //  'processing', 'completed', 'failed'
    // 报告数据
    reportImageUrls: [],
    reportPdfUrl: '',
    testResults: [],
    resultSummaryText: '',
    resultSummaryColor: '',
    
    // 轮询管理
    statusCheckTimer: null as number | null,
    statusCheckCount: 0,
    MAX_STATUS_CHECKS: 10,
  },

  onLoad(options: any) {
    if (options.id) {
      this.setData({
        recordId: options.id,
        // 重置状态
        showFailureNotice: false,
        reportImageUrls: []
      });
      this.startStatusPolling();
      console.log('当前报告对应的记录ID:', options.id);
      // 【调用】无论如何都根据静态数据生成一次总结
      //this.generateResultSummary(); 
      // 【核心修复】在页面加载时，立即调用函数去获取报告数据
      //this.fetchReportData();
      //this.fetchReportImages(this.data.recordId);
      // 同时，也触发后端的AI处理流程
      //this.triggerAIProcessing();
    }
    // 【修改】如果因为某种原因没有ID，我们也可以加载测试报告
    //if (!options.id) {
    //    this.fetchReportImages(null);
    //}
  },
  /**
   * 【核心】开始轮询检查报告状态
   */
  startStatusPolling() {
    // 先立即检查一次
    this.checkReportStatus();
    
    // 然后设置定时器，每隔3秒检查一次
    const timer = setInterval(() => {
      this.checkReportStatus();
    }, 3000); // 3000毫秒 = 3秒

    this.setData({ statusCheckTimer: timer });
  },
  /**
   * 检查报告状态的函数
   */
  checkReportStatus() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!this.data.recordId || !accessToken) {
      this.stopStatusPolling(); // 停止轮询
      return;
    }

    // 增加轮询次数并检查是否超时
    const newCount = this.data.statusCheckCount + 1;
    this.setData({ statusCheckCount: newCount });
    if (newCount > this.data.MAX_STATUS_CHECKS) {
      console.error('轮询超时，停止检查。');
      this.stopStatusPolling();
      wx.showToast({ title: '报告生成超时', icon: 'none' });
      this.setData({ showFailureNotice: true }); // 显示失败提示
      return;
    }

    console.log(`第 ${newCount} 次检查记录 ${this.data.recordId} 的状态...`);
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/report-details/${this.data.recordId}/`,
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        if (res.statusCode === 200 && res.data) {
          const status = res.data.status;
          console.log('获取到状态:', status);

          // 【核心】根据后端返回的状态，更新页面的 pageStatus
          if (status === 'completed') {
            this.stopStatusPolling();
            const formattedResults = this.formatDetectionResult(res.data.detection_result);
            this.setData({
              pageStatus: 'completed', // 切换到“已完成”视图
              testResults: formattedResults,
              reportImageUrls: res.data.image_urls || [],
              reportPdfUrl: res.data.report_pdf_url || ''
            });
            this.generateResultSummary(formattedResults);
          } else if (status === 'failed') {
            this.stopStatusPolling();
            this.setData({ pageStatus: 'failed' }); // 切换到“失败”视图
          } else {
            // 'pending' 或 'processing' 状态
            this.setData({ pageStatus: 'processing' }); // 切换到“处理中”视图
          }
        }
      },
      fail: () => {
        // 网络请求失败，也视为一种失败状态
        this.stopStatusPolling();
        this.setData({ pageStatus: 'failed' });
      }
    });
  },
  /**
   * 【新增】将后端返回的AI JSON结果，格式化为前端表格需要的数据结构
   */
  formatDetectionResult(result: any): Array<{ name: string; level: number; color: string; levelText:string; }> {
    if (!result || !result.interpretation) {
      return [];
    }
    
    const interpretation = result.interpretation;
    const formatted: Array<{ name: string; level: number; color: string; levelText: string; }> = [];
    
    // 按照期望的顺序遍历键
    const orderedKeys = ['T1', 'T2', 'T3', 'T4']; // 您可以自定义这里的顺序
    for (const key of orderedKeys) {
      if (interpretation.hasOwnProperty(key)) {
        const level = interpretation[key];
        formatted.push({
          name: ITEM_MAP[key] || key, // 从映射中获取中文名
          level: level,
          levelText: LEVEL_MAP[level]?.text || `${level}级`, // 从映射获取等级文本
          color: LEVEL_MAP[level]?.color || '#888888'      // 从映射获取颜色
        });
      }
    }
    return formatted;
  },
  
  /**
   * 停止轮询
   */
  stopStatusPolling() {
    if (this.data.statusCheckTimer) {
      clearInterval(this.data.statusCheckTimer);
      this.setData({ statusCheckTimer: null, statusCheckCount: 0 });
      console.log('轮询已停止。');
    }
  },
   // 当页面被卸载（比如用户返回）时，必须清除定时器，防止内存泄漏
   onUnload() {
    this.stopStatusPolling();
  },
  
  /**
   * 【新增】根据检测结果生成总结文字和颜色
   */
  generateResultSummary() {
    const results = this.data.testResults;
    let summaryText = '';
    let summaryColor = '';

    // 优先级 1: 检查是否存在3级
    if (results.some(result => result.level === 3)) {
      summaryText = '高度注意！您的检测中发现3级项目，这表明可能存在严重不耐受。建议您严格规避相关食物，并考虑咨询专业营养师或医生。';
      summaryColor = '#ef4444'; // 红色
    } 
    // 优先级 2: 检查是否存在2级
    else if (results.some(result => result.level === 2)) {
      summaryText = '中度注意。您的检测包含2级项目，建议您在日常饮食中适当减少或轮替食用相关食物，并观察身体反应。';
      summaryColor = '#f97316'; // 橘色
    }
    // 优先级 3: 检查是否存在1级
    else if (results.some(result => result.level === 1)) {
      summaryText = '轻度提示。检测中存在1级项目，表明可能存在轻微不耐受，日常可以多加留意，无需过度紧张。';
      summaryColor = '#eab308'; // 黄色
    }
    // 优先级 4: 全是0级
    else {
      summaryText = '太棒了！您的所有检测项目均为0级，食物耐受性良好，身体状态非常健康！请继续保持！';
      summaryColor = '#22c55e'; // 绿色
    }

    this.setData({
      resultSummaryText: summaryText,
      resultSummaryColor: summaryColor
    });
  },

  /**
   * 【新增】处理用户点击图片进行预览的函数
   */
  handleImagePreview(e: any) {
    // 从被点击的 image 组件上，获取我们通过 data-* 传递过来的数据
    const currentUrl = e.currentTarget.dataset.src;
    const allUrls = e.currentTarget.dataset.urls;

    if (!currentUrl || !allUrls) {
      wx.showToast({ title: '图片地址错误', icon: 'none' });
      return;
    }
    
    // 调用微信原生图片预览 API
    wx.previewImage({
      current: currentUrl, // 当前显示图片的http链接
      urls: allUrls,       // 需要预览的图片http链接列表
      success: () => {
        console.log('成功打开图片预览');
      },
      fail: (err) => {
        console.error('打开图片预览失败', err);
        wx.showToast({
          title: '预览失败',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 【修改】获取报告图片，现在可以接受一个可选的ID
   * @param recordId 用户记录ID，如果为null，则获取通用测试报告
   */
  fetchReportImages(recordId: number | null) {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) return; // 获取图片也需要认证，防止盗链

    let apiUrl = '';

    // 根据是否有ID，决定请求哪个API
    if (recordId) {
      // --- 这是未来要实现的逻辑 ---
      // 当报告生成程序做好后，会启用这个API
      // apiUrl = `https://.../api/report-images/${recordId}/`;
      console.log(`未来将为 recordId: ${recordId} 获取专属报告`);
      // 暂时是用通用的
      apiUrl = `https://wxminiprogram.mjjktech.com/api/report-images/`;
    } else {
      // --- 这是现在要测试的逻辑 ---
      // 获取通用的测试报告
      console.log('正在获取通用测试报告...');
      apiUrl = `https://wxminiprogram.mjjktech.com/api/report-images/`;
    }

    wx.showLoading({ title: '报告生成中...' });

    wx.request({
      url: apiUrl,
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
         // 将 res.data 强转为 any 类型，方便后续操作
         const responseData = res.data as any;
         if (res.statusCode === 200 && responseData && Array.isArray(responseData.image_urls) && responseData.image_urls.length > 0) {
          // 对URL数组进行自然排序
          const sortedUrls = responseData.image_urls.sort((a: string, b: string) => {
            // 提取文件名中的数字部分进行比较
            const numA = parseInt(a.match(/page_(\d+)\.jpg$/)?.[1] || '0');
            const numB = parseInt(b.match(/page_(\d+)\.jpg$/)?.[1] || '0');
            return numA - numB;
          });

          console.log('数据校验通过，【排序后】准备 setData:', sortedUrls);
          console.log('成功获取到PDF URL:', responseData.report_pdf_url);
          this.setData({
            reportImageUrls: sortedUrls,
            reportPdfUrl: responseData.report_pdf_url
          });
        } else {
          console.error('数据校验失败！未能从后端获取到有效的 image_urls 数组。');
          wx.showToast({
            title: '报告图片加载失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络请求失败', icon: 'none' });
      }
    });
  },
  /**
   * 从后端获取报告数据（包括PDF URL）
   */
  fetchReportData() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) {
      console.log("无法获取报告：accessToken不存在");
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/user-info/', // 请确保这是您的正确域名
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        console.log('【后端响应诊断】', res); // 保留这条日志用于调试
        if (res.statusCode === 200 && res.data && res.data.reportPdfUrl) {
          const originalPdfUrl = res.data.reportPdfUrl;
          const webViewUrl = `https://wxminiprogram.mjjktech.com/api/pdf-viewer/?pdf_url=${encodeURIComponent(originalPdfUrl)}`;
          console.log('原始PDF地址:', originalPdfUrl);
          console.log('构建的WebView地址:', webViewUrl);
          console.log('成功获取到报告PDF URL:', res.data.reportPdfUrl);
          this.setData({
            reportPdfUrl: originalPdfUrl, // 保存原始地址给下载功能用
            pdfWebViewUrl: webViewUrl,   // 将新地址给 web-view 用
          });
        } else {
          console.error('获取报告数据失败，或返回的数据中缺少 reportPdfUrl 字段。');
          wx.showToast({ title: '加载报告信息失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('【网络请求失败诊断】', err);
        wx.showToast({ title: '网络请求失败', icon: 'none' });
      }
    });
  },

  /**
   * 触发后端AI处理的函数
   */
  triggerAIProcessing() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!this.data.recordId || !accessToken) {
      console.error('无法触发AI处理：缺少recordId或accessToken');
      return;
    }

    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/process-photo/${this.data.recordId}/`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${accessToken}`
      },
      success: (res) => {
        if (res.statusCode === 200) {
          console.log('后端AI处理任务已成功触发');
          wx.showToast({ title: '报告后台生成中...', icon: 'loading', duration: 2000 });
        } else {
          console.error('触发AI处理失败', res);
        }
      },
      fail: (err) => {
        console.error('请求AI处理接口失败', err);
      }
    });
  },

  /**
   * 功能2：下载报告
   */
  handleDownloadReport() {
    if (!this.data.reportPdfUrl) {
      wx.showToast({ title: '报告地址不存在', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '正在下载...' });

    wx.downloadFile({
      url: this.data.reportPdfUrl,
      success: (res) => {
        if (res.statusCode === 200) {
          wx.saveFile({
            tempFilePath: res.tempFilePath,
            success: (saveRes) => {
              wx.hideLoading();
              wx.showModal({
                title: '下载成功',
                content: `文件已保存。您可以在微信聊天窗口的文件中找到它。`,
                showCancel: false,
              });
            },
            fail: () => {
              wx.hideLoading();
              wx.showToast({ title: '保存失败', icon: 'none' });
            }
          });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '下载失败', icon: 'none' });
      }
    });
  },
  
  /**
   * 功能3：分享
   */
  onShareAppMessage() {
    return {
      title: '这是我的检测报告，点击查看',
      path: `/pages/test-results/test-results?id=${this.data.recordId}`,
    }
  },
  onShareTimeline() {
    return {
      title: '我的检测报告出炉啦！',
      query: `id=${this.data.recordId}`,
    }
  },
  
  // 占位函数
  handlePreviousTest() {
    wx.reLaunch({ url: '/pages/first_page/first_page' });
  },
  goBack() {
    wx.reLaunch({ url: '/pages/first_page/first_page' });
  },
  /**
   * 【新增】用户点击“重新拍摄”按钮
   */
  reTakePhoto() {
    // 跳转回相机页面
    wx.reLaunch({
      url: '/pages/index/index'
    });
  },
  goToHistory() {
    wx.reLaunch({ url: '/pages/history/history' });
  },
})