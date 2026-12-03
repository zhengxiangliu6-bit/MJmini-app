// app.ts
App({
  globalData: {
    statusBarHeight: 0,
    userInfo: null as WechatMiniprogram.UserInfo | null,
    accessToken: null as string | null,
    // 【新增】定义一个回调函数，当userInfo准备好后调用
    userInfoReadyCallback: null as ((res: WechatMiniprogram.UserInfo) => void) | null,
    // 【新增】 用于存储用户手机号
    phone: null as string | null,
    loginStatusWatchers: [] as Array<() => void>,
    // 【新增】一个明确的、经过验证的登录状态标志
    isLoggedIn: false, 
  },

  onLaunch() {
    // 小程序启动时，获取系统信息
    const systemInfo = wx.getSystemInfoSync();
    
    // 将状态栏高度存入全局数据
    this.globalData.statusBarHeight = systemInfo.statusBarHeight;

    // 1. 加载自定义字体
    wx.loadFontFace({
      // [核心] family 是你给这个字体起的名字，后续在 CSS 中会使用这个名字
      family: 'AlibabaPuHuiTi', 
      
      // [核心] source 指向你的字体文件路径
      // 注意：必须以 'url("...")' 的格式包裹
      source: 'url("https://wxminiprogram.mjjktech.com:41536/down/mVAri8JvDPvI.ttf")',
      
      // [可选] 这是一个很好的习惯，可以帮助你调试
      success: (res) => {
        console.log('字体加载成功:', res.status)
      },
      fail: (err) => {
        console.error('字体加载失败:', err.status, err.errMsg)
      },
      complete: () => {
        console.log('字体加载完成，无论成功与否。')
      }
    });
    
    // 启动时，先尝试用本地缓存的Token登录
    const accessToken = wx.getStorageSync('accessToken');
    if (accessToken) {
      console.log('发现本地存在Token，尝试用Token获取用户信息...');
      this.globalData.isLoggedIn = true;
      this.checkTokenAndGetUserInfo(accessToken);
    } else {
      // 【修改】本地无Token，确保登录状态为false并通知
      this.globalData.isLoggedIn = false;
      this.notifyLoginStatusChange(); // 初始状态也通知一次
      console.log('本地无Token，需要用户手动授权登录。');
    }
  },
  notifyLoginStatusChange() {
    this.globalData.loginStatusWatchers.forEach(watcher => {
      // 【修改】确保在调用watcher之前，全局状态已经更新
      if (typeof watcher === 'function') {
        watcher();
      }
    });
  },
  /**
   * 【核心新增】全局退出登录方法
   * 所有页面的退出登录功能都应该调用此方法
   */
  logout() {
    console.log('执行全局退出登录流程...');
    // 1. 清除本地缓存
    wx.removeStorageSync('accessToken');
    
    // 2. 重置内存中的所有用户相关状态
    this.globalData.accessToken = null;
    this.globalData.userInfo = null;
    this.globalData.phone = null;
    this.globalData.isLoggedIn = false; // <-- 关键！
    
    // 3. 广播通知所有组件，登录状态已改变
    this.notifyLoginStatusChange();
  },
  checkTokenAndGetUserInfo(token: string) {
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/user-info/',
      method: 'GET',
      header: {
        'Authorization': `Bearer ${token}`
      },
      success: (res: any) => {
        if (res.statusCode === 200) {
          // Token验证成功，我们的乐观假设是正确的。
          // 更新用户信息即可。登录状态已经是true，无需改变。
          console.log('Token有效，用户信息已更新:', res.data);
          this.globalData.userInfo = res.data;
          this.globalData.accessToken = token;
          // (可选) 如果有页面需要等待用户信息更新，可以在这里通知
          // this.notifyLoginStatusChange(); 
        } else {
          // 【核心修改】Token验证失败！我们的乐观假设是错误的。
          console.log('Token无效或已过期，纠正登录状态');
          // 清除所有登录信息
          wx.removeStorageSync('accessToken');
          this.globalData.accessToken = null;
          this.globalData.userInfo = null;
          // 将登录状态纠正为 false
          this.globalData.isLoggedIn = false; 
          // **立即通知所有组件**，UI会据此更新（例如TabBar会隐藏，首页会弹窗）
          this.notifyLoginStatusChange(); 
        }
      },
      fail: () => {
        // 【核心修改】网络请求本身失败，也视为验证失败
        console.error('检查Token请求失败，纠正登录状态');
        this.globalData.isLoggedIn = false;
        // 同样需要通知所有组件
        this.notifyLoginStatusChange();
      }
    });
  },
  /**
   * 【新增】提供给组件，用于注册监听
   */
  watchLoginStatus(watcher: () => void) {
    this.globalData.loginStatusWatchers.push(watcher);
  },
  /**
   * 【新增】提供给组件，用于移除监听
   */
  unwatchLoginStatus(watcher: () => void) {
    this.globalData.loginStatusWatchers = this.globalData.loginStatusWatchers.filter(
      item => item !== watcher
    );
  },
  /**
   * 【新增】一个统一的函数，用于通知所有监听者
   */
  notifyLoginStatusChange() {
    this.globalData.loginStatusWatchers.forEach(watcher => {
      watcher();
    });
  },
  

  /**
   * 【新增】检查Token有效性并获取用户信息
   * @param token 要验证的Token
   */
  checkTokenAndGetUserInfo(token: string) {
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/user-info/',
      method: 'GET',
      header: {
        'Authorization': `Bearer ${token}`
      },
      success: (res: any) => {
        if (res.statusCode === 200) {
          // Token有效，后端成功返回用户信息
          console.log('Token有效，成功获取到用户信息:', res.data);
          this.globalData.userInfo = res.data;
          console.log('globalData.userInfo内容：',this.globalData.userInfo)
          this.globalData.accessToken = token;
          if (this.globalData.userInfoReadyCallback) {
            this.globalData.userInfoReadyCallback(res.data);
          }
        } else {
          // Token无效或过期（通常后端会返回401）
          console.log('Token无效或已过期，需要重新登录。');
          // 清除失效的Token
          wx.removeStorageSync('accessToken');
          this.globalData.accessToken = null;
          // 调用 wx.login() 来静默获取新的code，为下一次登录做准备
          this.loginWithCode(); 
        }
      },
      fail: () => {
        console.error('检查Token请求失败');
      }
    });
  },

  /**
   * 【新增】使用 wx.login 的 code 向后端换取新Token
   * 这个函数现在由 index.ts 的登录按钮触发
   */
  loginWithCode(callback?: (success: boolean) => void) {
    wx.login({
      success: res => {
        if (res.code) {
          wx.request({
            url: 'https://wxminiprogram.mjjktech.com/api/login/',
            method: 'POST',
            data: { code: res.code },
            success: (loginRes: any) => {
              if (loginRes.statusCode === 200 && loginRes.data.access_token) {
                const accessToken = loginRes.data.access_token;
                console.log('成功换取到新的 Access Token');
                this.globalData.accessToken = accessToken;
                wx.setStorageSync('accessToken', accessToken);
                // 如果有回调函数，则执行它
                callback?.(true);
              } else {
                callback?.(false);
              }
            },
            fail: () => {
              callback?.(false);
            }
          });
        }
      },
    });
  },
})