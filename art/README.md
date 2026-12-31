# 榕湾美术资源

**晴日低多边形**。暖白旧教练车、深灰内饰和蓝铁皮棚在晴天共用同一套色板。方向盘缝线和露底磨痕、黄色回正胶带、红绳挂件、锥桶便签、蓝红袖口和双色鞋带帮助辨认局部动作。场景标志、号牌、仪表和贴纸使用本地 Canvas 纹理。

![Blender 驾驶舱预览](previews/cockpit.png)

## 模型从哪里来

- `raw/driver.glb` 和 `raw/car.glb` 来自本项目在已连接的 Tripo Studio 分别生成的一名原创教练与一辆轿车。两次均选择分件生成，分别得到 65 和 71 个源网格。保存原始导出文件，未将在线 API 接入游戏。
- 用 cli-anything-blender 搭出座舱尺度与视角，保留 `blender/blocking.blend-cli.json`。Blender Python 脚本负责导入、分切、姿态、枢轴、网格精修、简化和批量导出。
- 外景司机保留分件衬衣、头脸、帽檐、前臂和鞋等。重新定位肩肘腕，切开并封闭裤腿，调整髋膝踝到坐姿。补瞳孔、袖口和踝部接缝。外景、驾驶舱和脚舱分开建模，第一人称手掌和鞋底可独立调节。
- 车身保留分件钣金和雨刷等，重做车窗、柱梁、透明玻璃、灯组、格栅、座椅、车轮和顶部教练车灯箱。远处停放的车和坡后催促车共用简化版。
- 驾驶舱和脚舱由 Blender 精确建模。手掌有握紧、张开形态键。掌心、鞋底和机械接触点分别留有局部坐标。客户端用服务端末端姿态和躯干位移解算肘、膝，并驱动踏板、盘心和挡杆。
- 道路、坡面、减速带、道闸、房屋、路牌和树木由 `client/scene/` 程序化绘制，音效使用 Web Audio 合成。没有在线贴图或在线音源。

## 编辑与导出

| 可编辑工程 | 游戏文件 | 三角形 | 编辑入口 |
|---|---|---:|---|
| [driver.blend](blender/driver.blend) | `driver.glb` | 38,462 | `Torso`、`Head`、左右 `UpperArm`、`Forearm`、`Hand`、`Thigh`、`Shin`、`Shoe` |
| [sedan.blend](blender/sedan.blend) | `sedan.glb` | 49,639 | `Body`、`CabinWheel`、`WheelFL`、`WheelFR`、`WheelRL`、`WheelRR` |
| 同上，脚本另导出低模 | `parked.glb` | 6,479 | `tools/car.py` 中的简化与选集导出 |
| [cockpit.blend](blender/cockpit.blend) | `cockpit.glb` | 54,392 | `Wheel`、`Shifter`、`Knob`、`Handbrake`、`BrakeTip`、`KeyContact`、`GripL`、`GripR` |
| [pedals.blend](blender/pedals.blend) | `pedals.glb` | 12,098 | `Gas`、`Clutch`、`Brake`、各自的 `Surface`、`SoleL`、`SoleR` |

单位为米。Blender 中 +Y 向前、+Z 向上，GLB 和 Three.js 中 −Z 向前、+Y 向上。道路里程 `s` 对应 `−Z`。旋转、抓握和踩踏均以各自局部枢轴为准。编辑时保留节点名，改机械触点时一并更新 `shared/rig.ts` 和 `client/surface.ts`。

### 在副本中重建

仓库已经包含成品。以下命令会重新生成指定工程、预览与游戏 GLB，先备份手工编辑内容。使用的 Blender 版本为 5.3.1。安装 npm 依赖后，在仓库根目录的 PowerShell 运行。

```powershell
npm.cmd run art:decode
foreach ($asset in @('driver','car','pedals','cockpit')) {
    blender.exe -b --factory-startup -t 12 --python-exit-code 1 --python "$PWD\art\tools\build.py" -- "$PWD\art\decoded" $asset
    if ($LASTEXITCODE -ne 0) { throw "Blender failed on $asset" }
}
```

`art:decode` 使用 Three.js 自带的 MeshoptDecoder 处理这两个源文件的压缩和法线量化，不发起 Tripo 任务。最后一条建模命令末尾可追加 `fast` 跳过驾驶舱 Cycles 预览。游戏成品在 `client/public/models/`，重新构建即可加载。

| 司机坐姿 | 教练车 | 脚舱 |
|---|---|---|
| ![司机](previews/driver.png) | ![车辆](previews/sedan.png) | ![脚舱](previews/pedals.png) |

本页图片均为 Blender 预览。浏览器实机画面见[验收记录](../reports/测试报告.md)。
