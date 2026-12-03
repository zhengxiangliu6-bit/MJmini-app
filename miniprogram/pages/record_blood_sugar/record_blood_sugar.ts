// pages/record_blood_sugar/record_blood_sugar.ts
const app = getApp<IAppOption>()

const getLoopArray = (start: number, end: number) => {
  const array = [];
  for (let i = start; i <= end; i++) {
    array.push(i < 10 ? '0' + i : '' + i);
  }
  return array;
}
const getMonthDay = (year: number, month: number) => {
  const days = new Date(year, month, 0).getDate();
  return getLoopArray(1, days);
}

const formatTimeForUI = (fullTime: string) => {
  if (!fullTime) return { dateStr: '--', timeStr: '--' };
  try {
    // 处理后端返回的时间字符串
    // 后端格式: "2026-01-21 09:30:00"
    // 需要转换为本地时间显示
    let dateObj: Date;

    if (fullTime.includes('T')) {
      // ISO格式: "2026-01-21T09:30:00"
      dateObj = new Date(fullTime);
    } else {
      // 空格分隔格式: "2026-01-21 09:30:00"
      // 替换空格为T,并添加时区信息以避免UTC转换问题
      const timeWithT = fullTime.replace(' ', 'T');
      dateObj = new Date(timeWithT);
    }

    const month = (dateObj.getMonth() + 1).toString().padStart(2, '0');
    const day = dateObj.getDate().toString().padStart(2, '0');
    const hour = dateObj.getHours().toString().padStart(2, '0');
    const minute = dateObj.getMinutes().toString().padStart(2, '0');

    return {
      dateStr: `${month}-${day}`,
      timeStr: `${hour}:${minute}`
    };
  } catch (e) {
    console.error('时间格式化错误:', e, fullTime);
    return { dateStr: fullTime, timeStr: '' };
  }
}

Page({
  data: {
    statusBarHeight: 20,

    // === 1. 页面交互控制 ===
    showAddLayer: false,
    currentTab: 0,

    // === 2. 仪表盘与列表数据 ===
    historyList: [] as any[],
    membershipId: 0,
    memberName: '',
    dailyAverage: 0,
    chartData: [] as any[],
    chartPoints: [] as any[],
    xAxisLabels: [] as any[],
    selectedPoint: null as any,
    chartWidth: 0,
    scrollLeft: 0,
    showScrollHint: true,

    // === 2.5 历史记录筛选和分页 ===
    allRecords: [] as any[],
    displayRecords: [] as any[],
    recordsPage: 1,
    recordsPageSize: 5,
    hasMoreRecords: false,
    filterPeriod: '',
    filterDateRange: '',

    // === 3. 录入表单数据 ===
    date: '',
    time: '',
    tempImage: '',
    bgData: { value: '', period: '' },

    periodOptions: ['空腹', '早餐前', '早餐后', '午餐前', '午餐后', '晚餐前', '晚餐后', '睡前', '凌晨'],
    periodMap: {
      '空腹': 'fasting',
      '早餐前': 'before_breakfast',
      '早餐后': 'after_breakfast',
      '午餐前': 'before_lunch',
      '午餐后': 'after_lunch',
      '晚餐前': 'before_dinner',
      '晚餐后': 'after_dinner',
      '睡前': 'before_sleep',
      '凌晨': 'dawn'
    } as Record<string, string>,

    dateTimeArray: [] as any[][],
    dateTimeIndex: [] as number[],
  },

  onLoad(options: any) {
    if (app.globalData && app.globalData.statusBarHeight) {
      this.setData({ statusBarHeight: app.globalData.statusBarHeight });
    }

    // 获取成员ID
    const membershipId = wx.getStorageSync('currentMembershipId') || options.membershipId;
    if (membershipId) {
      this.setData({ membershipId: parseInt(membershipId) });
    }

    this.initDateTimePicker();
    this.fetchHistoryData();
  },

  // 【新增】切换 Tab 的逻辑
  switchTab(e: any) {
    const index = e.currentTarget.dataset.index;
    if (index === this.data.currentTab) return;

    this.setData({ currentTab: index });

    // 根据 tab 重新请求图表数据
    this.fetchHistoryData();
  },

  fetchHistoryData() {
    const membershipId = this.data.membershipId;
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    // 根据当前 tab 确定时间范围
    const rangeMap = ['day', 'week', 'month', 'year'];
    const timeRange = rangeMap[this.data.currentTab];

    const token = wx.getStorageSync('accessToken');
    const url = `https://wxminiprogram.mjjktech.com/api/record/bg/history/${membershipId}/?range=${timeRange}`;

    wx.showLoading({ title: '加载中...' });

    wx.request({
      url: url,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      success: (res: any) => {
        wx.hideLoading();

        if (res.statusCode === 200 && res.data) {
          const records = res.data.records || [];
          const stats = res.data.stats || {};

          // 格式化所有记录
          const formattedList = records.map((item: any) => {
            const uiTime = formatTimeForUI(item.recorded_at);
            return {
              id: item.id,
              value: item.value,
              period: item.measure_period,
              periodCode: item.measure_period_code,
              dateStr: uiTime.dateStr,
              timeStr: uiTime.timeStr,
              recorded_at: item.recorded_at
            };
          });

          // 准备图表数据 (按时间倒序转为正序)
          const chartData = [...records].reverse().map((item: any) => ({
            time: item.recorded_at,
            value: parseFloat(item.value)
          }));

          this.setData({
            allRecords: formattedList,
            historyList: formattedList,  // 用于顶部显示最新记录
            memberName: res.data.member_name || '',
            dailyAverage: stats.average || 0,
            chartData: chartData,
            recordsPage: 1
          });

          // 初始化显示记录(默认显示前5条,不受tab影响)
          this.updateDisplayRecords();

          // 渲染图表
          this.renderChart();
        } else {
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  updateDisplayRecords() {
    let filtered = this.data.allRecords;

    // 应用筛选条件
    if (this.data.filterPeriod) {
      filtered = filtered.filter((r: any) => r.periodCode === this.data.filterPeriod);
    }

    // 分页显示
    const pageSize = this.data.recordsPageSize;
    const page = this.data.recordsPage;
    const start = 0;
    const end = page * pageSize;

    const displayRecords = filtered.slice(start, end);
    const hasMoreRecords = end < filtered.length;

    this.setData({
      displayRecords,
      hasMoreRecords
    });
  },

  loadMoreRecords() {
    if (!this.data.hasMoreRecords) return;

    this.setData({
      recordsPage: this.data.recordsPage + 1
    });

    this.updateDisplayRecords();
  },

  onFilterPeriodChange(e: any) {
    const value = e.detail.value;
    const periodCode = value === '全部' ? '' : this.data.periodMap[value];

    this.setData({
      filterPeriod: periodCode,
      recordsPage: 1
    });

    this.updateDisplayRecords();
  },

  renderChart() {
    const chartData = this.data.chartData;
    if (chartData.length === 0) return;

    const maxValue = 12;
    const minValue = 0;

    // 计算图表宽度
    // 每个数据点间隔120rpx,最少显示屏幕宽度
    const minWidth = 600; // 最小宽度(rpx)
    const pointSpacing = 120; // 数据点间距(rpx)
    const calculatedWidth = Math.max(minWidth, chartData.length * pointSpacing + 100);


    // 显示滑动提示(超过5个点时)
    const showScrollHint = chartData.length > 5;

    // 计算图表点的绝对位置(rpx)
    const chartPoints = chartData.map((item: any, index: number) => {
      // 绝对X坐标(rpx)
      const absoluteX = 60 + index * pointSpacing;

      // Y坐标百分比
      const yPercent = ((item.value - minValue) / (maxValue - minValue)) * 90 + 5;

      return {
        absoluteX: absoluteX,
        y: yPercent,
        value: item.value,
        time: this.formatChartTime(item.time),
        period: this.data.allRecords[chartData.length - 1 - index]?.period || '',
        rawTime: item.time
      };
    });

    // 生成X轴标签
    const xAxisLabels = chartData.map((item: any, index: number) => {
      return {
        label: this.getShortTimeLabel(item.time),
        absoluteX: 60 + index * pointSpacing
      };
    });

    // 滚动到最右侧(最新数据)
    const scrollLeft = Math.max(0, calculatedWidth - 600);

    this.setData({
      chartPoints,
      xAxisLabels,
      chartWidth: calculatedWidth,
      scrollLeft,
      showScrollHint
    });

    // 2秒后隐藏滑动提示
    if (showScrollHint) {
      setTimeout(() => {
        this.setData({ showScrollHint: false });
      }, 3000);
    }

    // 不再绘制折线，只显示数据点
    // setTimeout(() => {
    //   this.drawLineChart(chartPoints, calculatedWidth);
    // }, 100);
  },

  formatChartTime(timeStr: string) {
    try {
      // 统一时间解析方式
      let date: Date;
      if (timeStr.includes('T')) {
        date = new Date(timeStr);
      } else {
        date = new Date(timeStr.replace(' ', 'T'));
      }

      const month = date.getMonth() + 1;
      const day = date.getDate();
      const hour = date.getHours().toString().padStart(2, '0');
      const minute = date.getMinutes().toString().padStart(2, '0');
      return `${month}/${day} ${hour}:${minute}`;
    } catch (e) {
      console.error('图表时间格式化错误:', e, timeStr);
      return timeStr;
    }
  },

  generateXAxisLabels(chartData: any[]) {
    if (chartData.length === 0) return [];

    const labels = [];
    const maxLabels = 5; // 最多显示5个标签

    if (chartData.length <= maxLabels) {
      // 数据点少，显示所有
      chartData.forEach((item: any, index: number) => {
        const position = chartData.length > 1
          ? (index / (chartData.length - 1)) * 90 + 5
          : 50;
        labels.push({
          label: this.getShortTimeLabel(item.time),
          position: position
        });
      });
    } else {
      // 数据点多，均匀显示
      for (let i = 0; i < maxLabels; i++) {
        const dataIndex = Math.floor((i / (maxLabels - 1)) * (chartData.length - 1));
        const item = chartData[dataIndex];
        const position = (dataIndex / (chartData.length - 1)) * 90 + 5;
        labels.push({
          label: this.getShortTimeLabel(item.time),
          position: position
        });
      }
    }

    return labels;
  },

  getShortTimeLabel(timeStr: string) {
    try {
      // 统一时间解析方式
      let date: Date;
      if (timeStr.includes('T')) {
        date = new Date(timeStr);
      } else {
        date = new Date(timeStr.replace(' ', 'T'));
      }

      const currentTab = this.data.currentTab;

      if (currentTab === 0) {
        // 日视图：显示时:分
        const hour = date.getHours().toString().padStart(2, '0');
        const minute = date.getMinutes().toString().padStart(2, '0');
        return `${hour}:${minute}`;
      } else if (currentTab === 1) {
        // 周视图：显示月/日
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}/${day}`;
      } else {
        // 月/年视图：显示月/日
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}/${day}`;
      }
    } catch (e) {
      console.error('X轴时间标签格式化错误:', e, timeStr);
      return '';
    }
  },

  drawLineChart(points: any[], chartWidth: number) {
    if (points.length === 0) return;

    // 使用新API获取系统信息(兼容旧版本)
    const windowInfo = (wx as any).getWindowInfo ? (wx as any).getWindowInfo() : wx.getSystemInfoSync();
    const dpr = windowInfo.pixelRatio;
    const windowWidth = windowInfo.windowWidth;

    const query = wx.createSelectorQuery();
    query.select('#bloodSugarChart').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0]) return;

      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');

      // 设置Canvas实际宽度
      const rpxToPx = 750 / windowWidth;
      const canvasWidthPx = chartWidth / rpxToPx;
      canvas.width = canvasWidthPx * dpr;
      canvas.height = res[0].height * dpr;
      ctx.scale(dpr, dpr);

      const width = canvasWidthPx;
      const height = res[0].height;

      // 清空画布
      ctx.clearRect(0, 0, width, height);

      if (points.length < 2) return;

      // 绘制平滑折线
      ctx.strokeStyle = '#00b9b3';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 计算所有点的坐标
      const coords = points.map((point: any) => ({
        x: point.absoluteX / rpxToPx,
        y: height - (point.y / 100) * height
      }));

      // 绘制平滑曲线
      if (coords.length === 2) {
        // 只有两个点时直接连线
        ctx.beginPath();
        ctx.moveTo(coords[0].x, coords[0].y);
        ctx.lineTo(coords[1].x, coords[1].y);
        ctx.stroke();
      } else if (coords.length > 2) {
        // 使用Cardinal样条插值绘制平滑曲线
        ctx.beginPath();
        ctx.moveTo(coords[0].x, coords[0].y);

        for (let i = 0; i < coords.length - 1; i++) {
          const p0 = coords[Math.max(i - 1, 0)];
          const p1 = coords[i];
          const p2 = coords[i + 1];
          const p3 = coords[Math.min(i + 2, coords.length - 1)];

          // Cardinal样条张力参数
          const tension = 0.3;

          // 计算控制点
          const cp1x = p1.x + (p2.x - p0.x) * tension;
          const cp1y = p1.y + (p2.y - p0.y) * tension;
          const cp2x = p2.x - (p3.x - p1.x) * tension;
          const cp2y = p2.y - (p3.y - p1.y) * tension;

          ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
        }

        ctx.stroke();
      }

      // 绘制阴影区域
      const firstX = points[0].absoluteX / rpxToPx;
      const lastX = points[points.length - 1].absoluteX / rpxToPx;

      ctx.lineTo(lastX, height);
      ctx.lineTo(firstX, height);
      ctx.closePath();

      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, 'rgba(0, 185, 179, 0.15)');
      gradient.addColorStop(1, 'rgba(0, 185, 179, 0.01)');
      ctx.fillStyle = gradient;
      ctx.fill();
    });
  },

  onChartScroll(e: any) {
    // 记录当前滚动位置
    this.setData({ scrollLeft: e.detail.scrollLeft });

    // 滚动时隐藏提示框
    if (this.data.selectedPoint) {
      this.setData({ selectedPoint: null });
    }
  },

  onPointTap(e: any) {
    const index = e.currentTarget.dataset.index;
    const point = this.data.chartPoints[index];

    if (this.data.selectedPoint && this.data.selectedPoint.absoluteX === point.absoluteX) {
      this.setData({ selectedPoint: null });
    } else {
      // 计算点在屏幕上的位置 (相对于 chart-box)
      let screenX = point.absoluteX - this.data.scrollLeft + 60;

      // 【修改点 1】增大提示框半宽预估值
      // 原来是 70，因为内容较多（数值+单位+时间+标签），建议改为 110 或 120
      const tooltipHalfWidth = 110; 
      
      // 【修改点 2】更精确的容器宽度计算
      // 屏幕宽 750 - main-card外边距(30*2) - main-card内边距(30*2) ≈ 630rpx
      // 这里的 630 是 chart-box 的实际可视宽度
      const containerWidth = 630; 

      const minX = tooltipHalfWidth + 10;  // 左边界
      const maxX = containerWidth - tooltipHalfWidth - 10;  // 右边界

      // 边界限制逻辑
      if (screenX < minX) {
        screenX = minX;
      } else if (screenX > maxX) {
        screenX = maxX;
      }

      // 判断提示框显示位置 (Y坐标高于60%时显示在下方)
      const showBelow = point.y > 60;

      this.setData({
        selectedPoint: {
          ...point,
          screenX: screenX,
          showBelow: showBelow
        }
      });

      // 重新计时隐藏
      if (this._tooltipTimer) clearTimeout(this._tooltipTimer);
      this._tooltipTimer = setTimeout(() => {
        this.setData({ selectedPoint: null });
      }, 3000);
    }
  },

  openAddModal() {
    this.setData({ showAddLayer: true });
    this.initDateTimePicker();
  },
  closeAddModal() {
    this.setData({ showAddLayer: false });
  },
  goBack() { 
    wx.navigateBack(); 
  },
  onBgInput(e: any) { this.setData({ 'bgData.value': e.detail.value }); },
  onPeriodPickerChange(e: any) {
    const index = e.detail.value;
    const selectedStr = this.data.periodOptions[index];
    this.setData({ 'bgData.period': selectedStr });
  },
  initDateTimePicker() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const years = getLoopArray(currentYear - 10, currentYear + 10);
    const months = getLoopArray(1, 12);
    const days = getMonthDay(currentYear, currentMonth);
    const hours = getLoopArray(0, 23);
    const minutes = getLoopArray(0, 59);
    const dateTimeArray = [years, months, days, hours, minutes];
    const indexYear = years.indexOf(currentYear + '');
    const indexMonth = months.indexOf((currentMonth < 10 ? '0' + currentMonth : '' + currentMonth));
    const indexDay = days.indexOf((currentDay < 10 ? '0' + currentDay : '' + currentDay));
    const indexHour = hours.indexOf((currentHour < 10 ? '0' + currentHour : '' + currentHour));
    const indexMinute = minutes.indexOf((currentMinute < 10 ? '0' + currentMinute : '' + currentMinute));
    const dateTimeIndex = [
      indexYear > -1 ? indexYear : 0,
      indexMonth > -1 ? indexMonth : 0,
      indexDay > -1 ? indexDay : 0,
      indexHour > -1 ? indexHour : 0,
      indexMinute > -1 ? indexMinute : 0
    ];
    this.setData({
      dateTimeArray: dateTimeArray,
      dateTimeIndex: dateTimeIndex,
      date: `${currentYear}-${currentMonth < 10 ? '0' + currentMonth : currentMonth}-${currentDay < 10 ? '0' + currentDay : currentDay}`,
      time: `${currentHour < 10 ? '0' + currentHour : currentHour}:${currentMinute < 10 ? '0' + currentMinute : currentMinute}`
    });
  },
  changeDateTimeColumn(e: any) {
    const { column, value } = e.detail;
    const data = this.data;
    const dateTimeArray = data.dateTimeArray;
    let dateTimeIndex = data.dateTimeIndex;
    dateTimeIndex[column] = value;
    if (column === 0 || column === 1) {
      const currentYearStr = dateTimeArray[0][dateTimeIndex[0]];
      const currentMonthStr = dateTimeArray[1][dateTimeIndex[1]];
      const newDays = getMonthDay(parseInt(currentYearStr), parseInt(currentMonthStr));
      dateTimeArray[2] = newDays;
      if (dateTimeIndex[2] >= newDays.length) {
        dateTimeIndex[2] = newDays.length - 1;
      }
    }
    this.setData({ dateTimeArray, dateTimeIndex });
  },
  changeDateTime(e: any) {
    const ids = e.detail.value;
    const arr = this.data.dateTimeArray;
    this.setData({
      dateTimeIndex: ids,
      date: `${arr[0][ids[0]]}-${arr[1][ids[1]]}-${arr[2][ids[2]]}`,
      time: `${arr[3][ids[3]]}:${arr[4][ids[4]]}`
    });
  },
  handleOCR() {
    // 跳转到 OCR 相机页面进行拍照识别
    wx.navigateTo({
      url: '/pages/ocr_camera/ocr_camera?type=bg',
      events: {
        // 监听 OCR 结果返回
        ocrResult: (result: any) => {
          console.log('收到OCR结果:', result);
          if (result.success && result.data) {
            const ocrData = result.data;
            this.setData({
              'bgData.value': String(ocrData.value || '')
            });
          }
        }
      }
    });
  },
  saveRecord() {
    if (!this.data.bgData.value) {
      wx.showToast({ title: '请填写血糖数值', icon: 'none' });
      return;
    }
    if (!this.data.bgData.period) {
      wx.showToast({ title: '请选择测量时段', icon: 'none' });
      return;
    }
    
    const membershipId = wx.getStorageSync('currentMembershipId');
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    const fullTime = `${this.data.date} ${this.data.time}:00`;
    const periodCode = this.data.periodMap[this.data.bgData.period] || 'fasting';
    const token = wx.getStorageSync('accessToken');
    const url = 'https://wxminiprogram.mjjktech.com/api/record/bg/add/';

    wx.showLoading({ title: '保存中...' });

    const onSuccess = (serverRecord: any) => {
      wx.hideLoading();

      // 重置表单
      this.setData({
        showAddLayer: false,
        'bgData.value': '',
        'bgData.period': '',
        tempImage: ''
      });

      // 刷新历史记录和图表
      this.fetchHistoryData();

      wx.showToast({ title: '保存成功', icon: 'success' });
    };

    if (this.data.tempImage) {
      wx.uploadFile({
        url: url,
        filePath: this.data.tempImage,
        name: 'image',
        header: { 'Authorization': `Bearer ${token}` },
        formData: {
          'membership_id': membershipId,
          'value': this.data.bgData.value,
          'measure_period': periodCode,
          'recorded_at': fullTime,
          'source': 'ocr'
        },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            if (res.statusCode === 201) onSuccess(data);
            else { wx.hideLoading(); wx.showToast({ title: '保存失败', icon: 'none' }); }
          } catch (e) { wx.hideLoading(); wx.showToast({ title: '解析失败', icon: 'none' }); }
        },
        fail: () => { wx.hideLoading(); wx.showToast({ title: '网络错误', icon: 'none' }); }
      });
    } else {
      wx.request({
        url: url,
        method: 'POST',
        header: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        data: {
          membership_id: parseInt(membershipId),
          value: parseFloat(this.data.bgData.value),
          measure_period: periodCode,
          recorded_at: fullTime,
          source: 'manual'
        },
        success: (res: any) => {
          if (res.statusCode === 201) onSuccess(res.data);
          else { wx.hideLoading(); wx.showToast({ title: '保存失败', icon: 'none' }); }
        },
        fail: () => { wx.hideLoading(); wx.showToast({ title: '请求超时', icon: 'none' }); }
      });
    }
  }
})