// pages/first_page/first_page.ts
const app = getApp<IAppOption>()

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    showAuthPanel: false,
    isPrivacyAgreed: false, // 【新增】控制用户是否已同意隐私协议
    showAuthPanelAnimate: false, // 【新增】最好也把动画状态分离出来
    // --- 【核心】折叠面板的数据结构 ---
    accordionItems: [
      {
        // -------- 【大类1】过敏检测 -------------
        id: 'smart_detection',
        title: '智能检测分析',
        expanded: true, // 默认展开
        //子项卡片
        children: [
          {
            id: 'igg',
            type: 'action-card', // 卡片类型
            title: 'IgG即时居家检测',
            subtitle: '',
            desc: '',
            buttonText: '进入 >',
            image: '/assets/images/a2.jpg',
            color: '#d946ef', // IgG 的颜色
            detectiontypeid: 'igg',
            targetPage: '/pages/operation_steps/operation_steps?template_id=igg_food_v1' // 跳转目标页面
          },
          {
            id: 'ige',
            type: 'action-card', // 卡片类型
            title: 'IgE即时居家检测',
            subtitle: '',
            desc: '',
            buttonText: '进入 >',
            image: '/assets/images/a2.jpg',
            color: '#DA8C36', // IgG 的颜色
            detectiontypeid: 'ige',
            targetPage: '/pages/operation_steps/operation_steps?template_id=ige_allergen_v1'// 跳转目标页面
          }
        ]
      },
      {
        // -------- 【大类2】慢性病记录 -------------
        id: 'chronic',
        title: '慢性病记录',
        expanded: true, // 默认折叠
        //子项卡片
        children: [
          {
            id: 'blood_sugar',
            type: 'action-card',
            title: '血糖监测',
            subtitle: '',
            desc: '',
            buttonText: '记录 >',
            image: '/assets/images/a2.jpg',
            color: '#3B82F6', // 蓝色
            detectiontypeid: 'blood_sugar',
            targetPage: '/pages/member_select/member_select' // 暂时为空，功能开发中
          },
          {
            id: 'blood_pressure',
            type: 'action-card',
            title: '血压监测',
            subtitle: '',
            desc: '',
            buttonText: '记录 >',
            image: '/assets/images/a2.jpg',
            color: '#16a34a', // 绿色
            detectiontypeid: 'blood_pressure',
            targetPage: '/pages/member_select/member_select' // 暂时为空，功能开发中
          }
        ]
      },
      {
        // -------- 【大类3】身高体重 (新增) -------------
        id: 'body_metrics',
        title: '身高体重',
        expanded: true, // 新功能默认展开，方便老板查看
        children: [
          {
            id: 'bmi_monitor',
            type: 'action-card',
            title: 'BMI监测',
            subtitle: '成人体重记录',
            desc: '',
            buttonText: '记录 >',
            image: '/assets/images/a2.jpg',
            color: '#00b9b3', // 青绿色 - 与体重记录页面主题色一致
            detectiontypeid: 'weight',
            targetPage: '/pages/member_select/member_select'
          },
          {
            id: 'child_growth',
            type: 'action-card',
            title: '儿童成长监测',
            subtitle: '生长曲线记录',
            desc: '',
            buttonText: '记录 >',
            image: '/assets/images/a2.jpg',
            color: '#f59e0b', // 琥珀色 (Amber) - 比较活泼适合儿童
            detectiontypeid: 'child_growth',
            targetPage: '/pages/member_select/member_select'
          }
        ]
      },
      {
        // -------- 【大类4】历史记录 (新增) -------------
        id: 'question',
        title: '问卷筛查',
        expanded: true, // 新功能默认展开，方便老板查看
        children: [
          {
            id: 'igg_history',
            type: 'action-card',
            title: '总体过敏指数评估',
            subtitle: '',
            desc: '',
            buttonText: '查看 >',
            image: '/assets/images/a2.jpg',
            color: '#06b6d4', // 青色 (Cyan)
            detectiontypeid: 'igg_history',
            targetPage: '' 
          },
          {
            id: 'ige_history',
            type: 'action-card',
            title: '婴儿过敏风险评估',
            subtitle: '',
            desc: '',
            buttonText: '查看 >',
            image: '/assets/images/a2.jpg',
            color: '#06b6d4', 
            detectiontypeid: 'igg_history',
            targetPage: '' 
          },
          {
            id: 'igg_history',
            type: 'action-card',
            title: '糖尿病风险评估',
            subtitle: '',
            desc: '',
            buttonText: '查看 >',
            image: '/assets/images/a2.jpg',
            color: '#06b6d4', // 青色 (Cyan)
            detectiontypeid: 'igg_history',
            targetPage: '' 
          },
          {
            id: 'igg_history',
            type: 'action-card',
            title: '婴幼儿成长营养风险评估',
            subtitle: '',
            desc: '',
            buttonText: '查看 >',
            image: '/assets/images/a2.jpg',
            color: '#06b6d4', // 青色 (Cyan)
            detectiontypeid: 'igg_history',
            targetPage: '' 
          }
        ]
      }
    ]
  },
  
  // 页面显示时触发的生命周期函数
  onShow() {
    // 【核心新增】在这里调用 getTabBar() 并设置高亮
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      // 0 是 "首页" 在 list 数组中的索引
      this.getTabBar().setData({
        selected: 1
      });
    }
    this.checkLoginStatus();
  },
  checkLoginStatus() {
    // 检查全局是否有Token
    if (wx.getStorageSync('accessToken')) {
      // 如果有Token（已登录），确保面板是关闭的
      this.setData({
        showAuthPanel: false
      });
    } else {
      // 【核心修改】
      // 如果没有Token（未登录），不仅要显示面板，还要重置所有相关状态
      this.setData({
        showAuthPanel: true,
        isPrivacyAgreed: false, // <-- 关键！重置隐私协议勾选状态
        showAuthPanelAnimate: false // 先重置动画状态，确保每次都能触发
      });
      
      // 使用一个短暂的延时来触发CSS动画
      setTimeout(() => {
        this.setData({
          showAuthPanelAnimate: true
        });
      }, 50);
    }
  },
  /**
   * 当用户勾选/取消勾选隐私协议时触发
   */
  onPrivacyAgreeChange(e: WechatMiniprogram.CheckboxGroupChange) {
    const isAgreed = e.detail.value.includes('agreed');
    
    // 只有在用户本次操作是“勾选”时，才主动弹出隐私协议让用户确认
    if (isAgreed) {
      wx.requirePrivacyAuthorize({
        success: () => {
          console.log('用户通过 wx.requirePrivacyAuthorize 同意了协议');
          // 用户同意后，才真正将勾选状态置为 true
          this.setData({ isPrivacyAgreed: true });
        },
        fail: () => {
          console.log('用户在弹窗中拒绝了协议');
          // 用户拒绝了，什么都不做，isPrivacyAgreed 依然是 false
          // 这会导致 checkbox 在视觉上“勾选失败”，符合预期
        }
      });
    } else {
      // 如果用户是取消勾选，直接更新状态
      this.setData({ isPrivacyAgreed: false });
    }
  },
   /**
   * 用户点击蓝色文字链接，主动打开隐私协议页面
   */
  openPrivacyContract() {
    wx.openPrivacyContract({
      fail: () => {
        wx.showToast({ title: '打开失败，请重试', icon: 'none' });
      }
    });
  },
  /**
   * 处理手机号授权
   */
  handleGetPhoneNumber(e: any) {
    console.log(e.detail.code)  // 动态令牌
    console.log(e.detail.errMsg) // 回调信息（成功失败都会返回）
    console.log(e.detail.errno)  // 错误码（失败时返
    if (!this.data.isPrivacyAgreed) {
        wx.showToast({ title: '请先同意隐私协议', icon: 'none' });
        return;
    }
    
    if (e.detail.errMsg !== "getPhoneNumber:ok") {
      wx.showToast({ title: '您拒绝了手机号授权', icon: 'none' });
      return;
    }

    const phoneCode = e.detail.code;
    wx.showLoading({ title: '正在登录...' });

    wx.login({
      success: (loginRes) => {
        if (loginRes.code) {
          const loginCode = loginRes.code;
          wx.request({
            url: 'https://wxminiprogram.mjjktech.com/api/login-by-phone/', 
            method: 'POST',
            data: {
              code: phoneCode,
              loginCode: loginCode
            },
            success: (res: any) => {
              wx.hideLoading();
              if (res.statusCode === 200 && res.data.access_token) {
                const { access_token, phone } = res.data; // 【解构】同时获取 token 和 phone
                wx.setStorageSync('accessToken', access_token);
                app.globalData.accessToken = access_token;
                // 【新增】将手机号存入全局数据
                if (phone) {
                  app.globalData.phone = phone;
                }
                wx.showToast({ title: '登录成功', icon: 'success' });
                this.closeAuthPanel();
                // 【核心】通知所有监听者（比如 TabBar），登录状态已改变！
                app.globalData.isLoggedIn = true;
                app.notifyLoginStatusChange();
              } else {
                wx.showToast({ title: `登录失败: ${res.data.error || '请重试'}`, icon: 'none' });
              }
            },
            fail: (err) => {
              wx.hideLoading();
              console.error("请求失败详情：", err);
              // 把 err.errMsg 弹出来看看，如果是 "domain list is not in..." 就是没配域名，如果是 "connection refused" 就是连不上
              wx.showToast({ title: `请求失败: ${err.errMsg}`, icon: 'none' });
              wx.showToast({ title: '请求服务器失败', icon: 'none' });
            }
          });
        } else {
          wx.hideLoading();
          wx.showToast({ title: '获取登录凭证失败', icon: 'none' });
        }
      },
    });
  },

  handleCancelAuth() {
    this.closeAuthPanel();
  },

  closeAuthPanel() {
    this.setData({ showAuthPanelAnimate: false });
    setTimeout(() => { this.setData({ showAuthPanel: false }); }, 300);
  },


  onLoad() {
  },
   /**
   * 【新增】处理折叠面板点击事件
   */
  toggleAccordion(e: any) {
    const itemId = e.currentTarget.dataset.id;
    const newItems = this.data.accordionItems.map(item => {
      if (item.id === itemId) {
        return { ...item, expanded: !item.expanded };
      }
      // (可选) 如果你希望每次只展开一个，可以取消下面的注释
      // return { ...item, expanded: false };
      return item;
    });

    // 如果上面取消了注释，需要再找到当前点击的并展开
    // const currentItem = newItems.find(item => item.id === itemId);
    // if (currentItem) { currentItem.expanded = !currentItem.expanded; }

    this.setData({
      accordionItems: newItems
    });
  },
  /**
   * 【新增】处理子项卡片的点击跳转
   */
  handleCardClick(e: any) {
    const targetPage = e.currentTarget.dataset.page;
    if (!targetPage) {
      wx.showToast({ title: '功能开发中', icon: 'none' });
      return;
    }
    // 从 targetPage URL 中解析出 template_id
    const templateIdMatch = targetPage.match(/template_id=([^&]*)/);
    if (templateIdMatch && templateIdMatch[1]) {
      const templateId = templateIdMatch[1];
      console.log('用户选择了模板:', templateId);
     // 将用户的选择立刻存入本地缓存
     wx.setStorageSync('currentTemplateId', templateId);
    }
    // 同理，将detecitontypid存入本地缓存
    const detectionTypeId = e.currentTarget.dataset.detectiontypeid;
    console.log('用户选择了检测类型:', detectionTypeId);
    wx.setStorageSync('currentDetectionTypeId', detectionTypeId);


    // 跳转前检查登录状态
    if (!wx.getStorageSync('accessToken')) {
      // 如果未登录，则弹出授权面板，而不是直接跳转
      wx.showToast({ title: '请先登录', icon: 'none' });
      this.setData({ showAuthPanel: true });
      setTimeout(() => { this.setData({ showAuthPanelAnimate: true }); }, 50);
      return;
    }

    // 3. 【核心修改】判断跳转类型
    // 如果目标地址是 TabBar 页面 (检测分析页)，必须使用 switchTab
    if (targetPage === '/pages/first_page/first_page') {
      wx.switchTab({
        url: targetPage,
        success: () => {
          // 可选：跳转成功后手动更新 TabBar 的选中状态（虽然 TabBar 组件通常会自己在 onShow 处理）
          const page = getCurrentPages().pop();
          if (page && typeof page.getTabBar === 'function' && page.getTabBar()) {
            page.getTabBar().setData({ selected: 1 }); // 1 是检测分析的索引
          }
        }
      });
    } else {
      // 普通页面 (如快速记录页、IgG检测页) 使用 navigateTo
      wx.navigateTo({
        url: targetPage
      });
    }
  },

  /**
   * 跳转到检测流程页面
   */
  goToDetectionFlow() {
    // 【核心改动】在跳转前，检查用户是否已登录
    if (!wx.getStorageSync('accessToken')) {
      // 如果未登录，则弹出授权面板，而不是直接跳转
      wx.showToast({ title: '请先登录', icon: 'none' });
      this.setData({ showAuthPanel: true });
      setTimeout(() => { this.setData({ showAuthPanelAnimate: true }); }, 50);
      return;
    }

    // 如果已登录，则正常跳转
    wx.navigateTo({
      url: '/pages/operation_steps/operation_steps'
    });
  },
  goToHistory() {
    // 跳转前检查登录状态
    if (!wx.getStorageSync('accessToken')) {
      this.setData({ showAuthPanel: true });
      setTimeout(() => { this.setData({ showAuthPanelAnimate: true }); }, 50);
      return;
    }
    wx.navigateTo({
      url: '/pages/history/history'
    });
  },
  goToPersonalInfo() {
    // 跳转前检查登录状态
    if (!wx.getStorageSync('accessToken')) {
      this.setData({ showAuthPanel: true });
      setTimeout(() => { this.setData({ showAuthPanelAnimate: true }); }, 50);
      return;
    }
    //wx.showToast({ title: '暂未开放', icon: 'none' });
    wx.navigateTo({
      url: '/pages/my_profile/my_profile'
    });
  },
  

  /**
   * 处理 official-account 组件加载失败时的回调
   */
  handleOfficialAccountError(e: any) {
    console.error('official-account 组件加载失败:', e.detail);
    wx.showToast({
      title: '公众号组件加载失败',
      icon: 'none'
    });
  },
})