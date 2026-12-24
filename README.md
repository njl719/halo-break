# 星环截击 ｜ Halo Break

[**在线试玩**](https://halo-break-07.stillchub4.chatgpt.site/)　[**看扎啤跳胜利舞**](https://halo-break-07.stillchub4.chatgpt.site/#victory=scout)　[**探索鹤鸣风光**](https://halo-break-07.stillchub4.chatgpt.site/#gis=south)　[**下载发行版**](https://github.com/njl719/halo-break/releases/latest)

一款在浏览器里玩的卡通第一人称射击游戏。最多 6 人同场，支持组队、个人混战和三档人机。打开链接即可玩，无需注册。

[![小孩、霸霸、扎啤、奶娃和鹈骑在云巅庭院合影](docs/cast.jpg)](https://halo-break-07.stillchub4.chatgpt.site/#hero=cast&looks=57649&map=0)

## 第一局怎么玩

- **自己练一局**　进大厅点「30 秒热身」，或在「人机练习」里挑难度。
- **和朋友开黑**　点「创建房间」，选组队或混战，把房间里的邀请链接发给朋友。空位可以用人机补齐。
- **想逛地图**　从[鹤鸣风光](https://halo-break-07.stillchub4.chatgpt.site/#campus=0)进入漫游，探索 32 栋可进入的建筑，也能试试[天桥竞速](https://halo-break-07.stillchub4.chatgpt.site/#parkour=4)。
- **想看角色表演**　打开[角色图鉴](https://halo-break-07.stillchub4.chatgpt.site/#hero=scout)，点「胜利舞」或「胜利秀」。支持录制的浏览器可以直接保存 9∶16 短片。

| 第一人称视角 | 鹤鸣风光南区 |
| --- | --- |
| ![手持狙击枪站在教学楼外](docs/first-person.jpg) | [![鹤鸣风光南区俯视图](docs/south.jpg)](https://halo-break-07.stillchub4.chatgpt.site/#gis=south) |

## 操作

| 动作 | 键鼠 |
| --- | --- |
| 移动与转向 | WASD 移动，鼠标转向，Shift 冲刺，空格跳跃，C 蹲下 |
| 射击与开镜 | 左键射击，轻点右键或按 Z 切换瞄准，R 换弹 |
| 狙击镜 | 按 4 选狙击枪，X 切换 2×、4.7×、8×，开镜时也可滚动滚轮 |
| 切换与检视 | 数字 1 至 4 选枪，5 和 6 选刀，Q 切回上一把，F 检视 |
| 房间互动 | E 冲刺位移，G、H、B 表情，按住 Tab 看比分 |

手机对战请横屏。若浏览器开启了鼠标手势，按 Z 开镜可以避开右键拖动手势。

## 11.1 胜利秀

拿下团队胜利、个人混战独占第一，或在单人挑战中刷新本机纪录，角色就会登台庆祝。结算页能看比分、回放和合影。扎啤的「尾巴打个拍」配有 10 秒器乐舞曲《Pocket Disco》，点图可直接播放预览。

[![扎啤在胜利舞台上捧起爱心](docs/victory.jpg)](https://halo-break-07.stillchub4.chatgpt.site/#victory=scout)

## 在自己的电脑上运行

使用 Node.js 22.13 或更高版本，浏览器需支持 WebGL 2。开发环境使用 Node.js 22.23.4 验证。

```sh
git clone https://github.com/njl719/halo-break.git
cd halo-break
npm ci
npm run dev
```

在浏览器打开 [http://127.0.0.1:8787](http://127.0.0.1:8787)。启动命令会重新构建客户端、应用 SQL 迁移，并在本机运行 Worker。排行榜与房间数据存放在被 Git 忽略的 `.wrangler/` 下。开发时可打开两个独立的浏览器配置文件测试加入房间。

```sh
npm run check
```

这条命令会构建客户端、运行 TypeScript 检查，并依次执行 16 组测试。客户端与共享逻辑改动后，运行 `npm run build` 刷新 `public/game.js`。

| 路径 | 用途 |
| --- | --- |
| [client/](client/README.md) | Three.js 渲染、第一人称操作、音频、角色动作和回放 |
| [shared/](shared/) | 客户端与服务端共用的地图、碰撞、伤害和人机逻辑 |
| [worker/](worker/) | 游戏首页、房间同步、结算和排行榜 API |
| [drizzle/](drizzle/) | 从空数据库启动所需的 SQL 迁移 |
| [public/](public/) | 运行时模型、地图、音效和构建好的浏览器脚本 |
| [tests/](tests/) | 房间结算、地图可达性、人机、武器和动作测试 |

线上试玩由独立服务提供。房间与排行榜依赖 Worker 和 D1，单独托管静态文件无法运行联机功能。仓库中的数据库 ID 为本地开发占位值。部署自己的服务时需要单独创建 D1 数据库，绑定为 `DB` 并应用迁移。

## 资源与署名

运行所需的角色和场景资源随仓库提供。部分美术工具使用另行提供的原始建模工程，运行游戏无需安装 Blender。场景按游戏玩法设计，室内结构为原创。地图资料包含 [© OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 的数据。

第三方组件的许可见 [Three.js](public/THREE-LICENSE.txt) 和 [fflate](docs/FFLATE-LICENSE.txt)。胜利舞曲《Pocket Disco》由 Sound 生成。更多制作说明见[开发文档](client/README.md)。

## 自动发布

`main` 是线上游戏的发布分支。这里的客户端、公共资源、共享逻辑和房间服务会在构建与测试通过后同步到[原试玩地址](https://halo-break-07.stillchub4.chatgpt.site/)。查看[线上版本](https://halo-break-07.stillchub4.chatgpt.site/build-info.json)可以核对正在运行的 Git 提交。

修改游戏代码后先运行 `npm run check`，将重新生成的 `public/game.js` 与 `public/crew/cast.bin` 一起提交。数据库迁移、依赖和托管配置需要单独发布。自动更新保留线上数据库和原来的房间链接。
