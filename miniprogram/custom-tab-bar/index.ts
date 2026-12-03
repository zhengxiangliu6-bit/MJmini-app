// custom-tab-bar/index.ts
const app = getApp<IAppOption>();

Component({
  data: {
    selected: 0,
    color: "#8a8a8a",
    selectedColor: "#3B82F6",
    list: [
      {
        pagePath: "/pages/index_page/index_page",
        text: "首页"
      },
      {
        pagePath: "/pages/first_page/first_page",
        text: "检测分析"
      },
      {
        pagePath: "/pages/my_profile/my_profile",
        text: "个人中心"
      }
    ],
    // 【核心】控制 TabBar 是否显示的变量
    show: false
  },
   // 【新增】我们需要一个属性来保存绑定后的函数，方便后续移除
   lifetimes: {
    attached() {
      // 登录状态监听部分 (来自问题1的修复)
      this.loginStatusChangedHandler = this.checkLoginStatus.bind(this);
      app.watchLoginStatus(this.loginStatusChangedHandler);
      this.checkLoginStatus();
    },
    
    detached() {
      // 组件销毁时，移除监听
      app.unwatchLoginStatus(this.loginStatusChangedHandler);
    },
  },
  
  
  methods: {
    checkLoginStatus() {
      // 从缓存或全局变量中获取登录状态
      const isLoggedIn = app.globalData.isLoggedIn;
      if (this.data.show !== isLoggedIn) { // 避免不必要的 setData
        this.setData({ show: isLoggedIn });
      }
    },
    
    switchTab(e: any) {
      const data = e.currentTarget.dataset;
      const url = data.path;
      // 如果点击的路径是空的或者无效的，就不跳转 (为你中间的按钮做准备)
      if (!url || url.indexOf('undefined') > -1) {
        // 这里可以加一个提示，比如“功能开发中”
        wx.showToast({ title: '功能开发中', icon: 'none' });
        return;
      }

      wx.switchTab({ url });
      // 【保留】这句 setData 依然有用，它能提供点击时的即时反馈，
      // 虽然页面跳转后会被 attached 的逻辑覆盖，但能优化体验。
      //this.setData({ selected: data.index });
    }
  }
})