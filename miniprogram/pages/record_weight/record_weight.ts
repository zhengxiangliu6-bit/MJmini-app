// pages/record_weight/record_weight.ts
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
    let dateObj: Date;
    if (fullTime.includes('T')) {
      dateObj = new Date(fullTime);
    } else {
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

// BMI 分类函数
const getBMICategory = (bmi: number | null) => {
  if (!bmi) return null;
  if (bmi < 18.5) return { code: 'underweight', label: '偏瘦', color: '#faad14' };
  if (bmi < 24) return { code: 'normal', label: '正常', color: '#52c41a' };
  if (bmi < 28) return { code: 'overweight', label: '超重', color: '#faad14' };
  return { code: 'obese', label: '肥胖', color: '#ff4d4f' };
}

// 计算 BMI
const calculateBMI = (weight: number, height: number) => {
  if (!weight || !height) return null;
  const heightM = height / 100;
  return Math.round((weight / (heightM * heightM)) * 10) / 10;
}

Page({
  data: {
    statusBarHeight: 20,

    // === 1. 页面交互控制 ===
    showAddLayer: false,
    showHeightModal: false,
    currentTab: 0,

    // === 2. 仪表盘与列表数据 ===
    historyList: [] as any[],
    membershipId: 0,
    memberName: '',
    userHeight: null as number | null,
    chartData: [] as any[],
    chartPoints: [] as any[],
    xAxisLabels: [] as any[],
    selectedPoint: null as any,
    chartWidth: 0,
    scrollLeft: 0,
    showScrollHint: true,

    // Y轴范围（动态计算）
    yAxisMin: 40,
    yAxisMax: 100,
    yAxisLabels: ['85', '70', '55'],

    // BMI 指针位置
    bmiPointerPosition: 50,

    // === 2.5 历史记录分页 ===
    allRecords: [] as any[],
    displayRecords: [] as any[],
    recordsPage: 1,
    recordsPageSize: 5,
    hasMoreRecords: false,

    // === 3. 录入表单数据 ===
    date: '',
    time: '',
    tempImage: '',
    weightData: { weight: '', height: '' },
    tempHeight: '',

    // BMI 预览
    previewBMI: null as number | null,
    previewBMICategory: null as any,

    dateTimeArray: [] as any[][],
    dateTimeIndex: [] as number[],

    _tooltipTimer: null as any,
  },

  onLoad(options: any) {
    if (app.globalData && app.globalData.statusBarHeight) {
      this.setData({ statusBarHeight: app.globalData.statusBarHeight });
    }

    const membershipId = wx.getStorageSync('currentMembershipId') || options.membershipId;
    if (membershipId) {
      this.setData({ membershipId: parseInt(membershipId) });
    }

    this.initDateTimePicker();
    this.fetchHistoryData();
  },

  switchTab(e: any) {
    const index = e.currentTarget.dataset.index;
    if (index === this.data.currentTab) return;
    this.setData({ currentTab: index });
    this.fetchHistoryData();
  },

  fetchHistoryData() {
    const membershipId = this.data.membershipId;
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    const rangeMap = ['day', 'week', 'month', 'year'];
    const timeRange = rangeMap[this.data.currentTab];

    const token = wx.getStorageSync('accessToken');
    const url = `https://wxminiprogram.mjjktech.com/api/record/weight/history/${membershipId}/?range=${timeRange}`;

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
          const userHeight = res.data.user_height;

          // 格式化所有记录
          const formattedList = records.map((item: any) => {
            const uiTime = formatTimeForUI(item.recorded_at);
            return {
              id: item.id,
              weight: item.weight,
              height: item.height,
              bmi: item.bmi,
              bmi_category: item.bmi_category || getBMICategory(item.bmi),
              dateStr: uiTime.dateStr,
              timeStr: uiTime.timeStr,
              recorded_at: item.recorded_at
            };
          });

          // 准备图表数据
          const chartData = [...records].reverse().map((item: any) => ({
            time: item.recorded_at,
            weight: parseFloat(item.weight),
            bmi: item.bmi ? parseFloat(item.bmi) : null,
            bmiCategory: item.bmi_category?.code || (item.bmi ? getBMICategory(item.bmi)?.code : null)
          }));

          // 计算 BMI 指针位置
          let bmiPointerPosition = 50;
          if (formattedList.length > 0 && formattedList[0].bmi) {
            const bmi = parseFloat(formattedList[0].bmi);
            // BMI范围 14-35 映射到 0-100%
            bmiPointerPosition = Math.min(100, Math.max(0, ((bmi - 14) / 21) * 100));
          }

          this.setData({
            allRecords: formattedList,
            historyList: formattedList,
            memberName: res.data.member_name || '',
            userHeight: userHeight,
            chartData: chartData,
            recordsPage: 1,
            bmiPointerPosition: bmiPointerPosition
          });

          this.updateDisplayRecords();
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
    const pageSize = this.data.recordsPageSize;
    const page = this.data.recordsPage;
    const end = page * pageSize;

    const displayRecords = this.data.allRecords.slice(0, end);
    const hasMoreRecords = end < this.data.allRecords.length;

    this.setData({ displayRecords, hasMoreRecords });
  },

  loadMoreRecords() {
    if (!this.data.hasMoreRecords) return;
    this.setData({ recordsPage: this.data.recordsPage + 1 });
    this.updateDisplayRecords();
  },

  renderChart() {
    const chartData = this.data.chartData;
    if (chartData.length === 0) return;

    // 计算 Y 轴范围（基于体重数据）
    const weights = chartData.map((d: any) => d.weight);
    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);

    // 留出 10% 的边距
    const range = maxWeight - minWeight || 10;
    const yAxisMin = Math.floor(minWeight - range * 0.1);
    const yAxisMax = Math.ceil(maxWeight + range * 0.1);

    // 计算 Y 轴标签
    const step = (yAxisMax - yAxisMin) / 4;
    const yAxisLabels = [
      Math.round(yAxisMax - step).toString(),
      Math.round(yAxisMax - step * 2).toString(),
      Math.round(yAxisMax - step * 3).toString()
    ];

    // 计算图表宽度
    const minWidth = 600;
    const pointSpacing = 120;
    const calculatedWidth = Math.max(minWidth, chartData.length * pointSpacing + 100);
    const showScrollHint = chartData.length > 5;

    // 计算图表点的位置
    const chartPoints = chartData.map((item: any, index: number) => {
      const absoluteX = 60 + index * pointSpacing;
      const yPercent = ((item.weight - yAxisMin) / (yAxisMax - yAxisMin)) * 90 + 5;

      return {
        absoluteX: absoluteX,
        y: yPercent,
        weight: item.weight,
        bmi: item.bmi,
        bmiCategory: item.bmiCategory || 'normal',
        time: this.formatChartTime(item.time),
        rawTime: item.time
      };
    });

    // 生成 X 轴标签
    const xAxisLabels = chartData.map((item: any, index: number) => ({
      label: this.getShortTimeLabel(item.time),
      absoluteX: 60 + index * pointSpacing
    }));

    // 滚动到最右侧
    const scrollLeft = Math.max(0, calculatedWidth - 600);

    this.setData({
      chartPoints,
      xAxisLabels,
      chartWidth: calculatedWidth,
      scrollLeft,
      showScrollHint,
      yAxisMin,
      yAxisMax,
      yAxisLabels
    });

    if (showScrollHint) {
      setTimeout(() => {
        this.setData({ showScrollHint: false });
      }, 3000);
    }
  },

  formatChartTime(timeStr: string) {
    try {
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
      return timeStr;
    }
  },

  getShortTimeLabel(timeStr: string) {
    try {
      let date: Date;
      if (timeStr.includes('T')) {
        date = new Date(timeStr);
      } else {
        date = new Date(timeStr.replace(' ', 'T'));
      }

      const currentTab = this.data.currentTab;

      if (currentTab === 0) {
        const hour = date.getHours().toString().padStart(2, '0');
        const minute = date.getMinutes().toString().padStart(2, '0');
        return `${hour}:${minute}`;
      } else {
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}/${day}`;
      }
    } catch (e) {
      return '';
    }
  },

  onChartScroll(e: any) {
    this.setData({ scrollLeft: e.detail.scrollLeft });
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
      let screenX = point.absoluteX - this.data.scrollLeft + 60;

      const tooltipHalfWidth = 110;
      const containerWidth = 630;
      const minX = tooltipHalfWidth + 10;
      const maxX = containerWidth - tooltipHalfWidth - 10;

      if (screenX < minX) screenX = minX;
      else if (screenX > maxX) screenX = maxX;

      const showBelow = point.y > 60;

      this.setData({
        selectedPoint: {
          ...point,
          screenX: screenX,
          showBelow: showBelow
        }
      });

      if (this.data._tooltipTimer) clearTimeout(this.data._tooltipTimer);
      const timer = setTimeout(() => {
        this.setData({ selectedPoint: null });
      }, 3000);
      this.setData({ _tooltipTimer: timer });
    }
  },

  openAddModal() {
    this.setData({
      showAddLayer: true,
      'weightData.weight': '',
      'weightData.height': '',
      previewBMI: null,
      previewBMICategory: null
    });
    this.initDateTimePicker();
  },

  closeAddModal() {
    this.setData({ showAddLayer: false });
  },

  showHeightModal() {
    this.setData({
      showHeightModal: true,
      tempHeight: this.data.userHeight ? String(this.data.userHeight) : ''
    });
  },

  closeHeightModal() {
    this.setData({ showHeightModal: false });
  },

  goBack() {
    wx.navigateBack();
  },

  onWeightInput(e: any) {
    const weight = e.detail.value;
    this.setData({ 'weightData.weight': weight });
    this.updatePreviewBMI();
  },

  onHeightInput(e: any) {
    const height = e.detail.value;
    this.setData({ 'weightData.height': height });
    this.updatePreviewBMI();
  },

  onTempHeightInput(e: any) {
    this.setData({ tempHeight: e.detail.value });
  },

  updatePreviewBMI() {
    const weight = parseFloat(this.data.weightData.weight);
    const height = this.data.userHeight || parseFloat(this.data.weightData.height);

    if (weight && height) {
      const bmi = calculateBMI(weight, height);
      const category = getBMICategory(bmi);
      this.setData({
        previewBMI: bmi,
        previewBMICategory: category
      });
    } else {
      this.setData({
        previewBMI: null,
        previewBMICategory: null
      });
    }
  },

  initDateTimePicker() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    const years = getLoopArray(currentYear - 50, currentYear + 50);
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
      dateTimeArray,
      dateTimeIndex,
      date: `${currentYear}-${currentMonth < 10 ? '0' + currentMonth : currentMonth}-${currentDay < 10 ? '0' + currentDay : currentDay}`,
      time: `${currentHour < 10 ? '0' + currentHour : currentHour}:${currentMinute < 10 ? '0' + currentMinute : currentMinute}`
    });
  },

  changeDateTimeColumn(e: any) {
    const { column, value } = e.detail;
    const dateTimeArray = this.data.dateTimeArray;
    let dateTimeIndex = this.data.dateTimeIndex;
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
    // OCR 功能预留
    wx.navigateTo({
      url: '/pages/ocr_camera/ocr_camera?type=weight',
      events: {
        ocrResult: (result: any) => {
          console.log('收到OCR结果:', result);
          if (result.success && result.data) {
            this.setData({
              'weightData.weight': String(result.data.weight || '')
            });
            this.updatePreviewBMI();
          }
        }
      }
    });
  },

  saveHeight() {
    const height = parseFloat(this.data.tempHeight);
    if (!height || height < 50 || height > 250) {
      wx.showToast({ title: '请输入有效身高', icon: 'none' });
      return;
    }

    const membershipId = this.data.membershipId;
    const token = wx.getStorageSync('accessToken');

    wx.showLoading({ title: '保存中...' });

    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/record/weight/height/${membershipId}/`,
      method: 'PUT',
      header: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: { height: height },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          this.setData({
            userHeight: height,
            showHeightModal: false
          });
          wx.showToast({ title: '身高已更新', icon: 'success' });
          // 刷新数据以更新 BMI
          this.fetchHistoryData();
        } else {
          wx.showToast({ title: res.data?.error || '保存失败', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  saveRecord() {
    const weight = parseFloat(this.data.weightData.weight);
    if (!weight || weight < 10 || weight > 500) {
      wx.showToast({ title: '请输入有效体重', icon: 'none' });
      return;
    }

    // 如果没有设置身高且输入了身高
    let height = this.data.userHeight;
    if (!height && this.data.weightData.height) {
      height = parseFloat(this.data.weightData.height);
      if (height < 50 || height > 250) {
        wx.showToast({ title: '请输入有效身高', icon: 'none' });
        return;
      }
    }

    const membershipId = wx.getStorageSync('currentMembershipId');
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    const fullTime = `${this.data.date} ${this.data.time}:00`;
    const token = wx.getStorageSync('accessToken');
    const url = 'https://wxminiprogram.mjjktech.com/api/record/weight/add/';

    wx.showLoading({ title: '保存中...' });

    const requestData: any = {
      membership_id: parseInt(membershipId),
      weight: weight,
      recorded_at: fullTime,
      source: 'manual'
    };

    if (height && !this.data.userHeight) {
      requestData.height = height;
    }

    wx.request({
      url: url,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: requestData,
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 201) {
          this.setData({
            showAddLayer: false,
            'weightData.weight': '',
            'weightData.height': '',
            previewBMI: null,
            previewBMICategory: null
          });

          // 如果返回了身高，更新本地
          if (res.data.height && !this.data.userHeight) {
            this.setData({ userHeight: res.data.height });
          }

          this.fetchHistoryData();
          wx.showToast({ title: '保存成功', icon: 'success' });
        } else {
          wx.showToast({ title: res.data?.error || '保存失败', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  }
});
