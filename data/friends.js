/**
 * ============================================================================
 * 2027 羊年元旦朋友专属网页 · 内容配置文件
 * ----------------------------------------------------------------------------
 * 你只需要编辑这个文件，就能自由增删朋友、照片、书信和定制兑换券！
 * ============================================================================
 */

window.NEWYEAR_CONFIG = {
  // 1. 自动解锁时间（北京时间 2027 年 2 月 6 日 00:00:00，丁未羊年大年初一）
  unlockTime: "2027-02-06T00:00:00+08:00",

  // 2. 落款署名（你自己的名字或称呼，可在每个朋友的配置里单独覆盖）
  defaultSender: "你的朋友",

  // 3. 全局默认背景音乐路径（已接入你放入的音乐）
  defaultBgm: "./assets/bgm/Mikann耙耙柑 - 长大后再见.mp3",

  // 4. 兑换券默认背景图（已去水印的喜羊羊与灰太狼大合照！）
  defaultVoucherBg: "./assets/voucher-bg.jpg",

  // 5. 拍立得底部白边小头像贴纸池（已从九宫格精准抠出全部 9 位角色，会按张轮换出现；
  //    也可以在单张照片里写 sticker: "./assets/stickers/02-lanyangyang.png" 指定角色，或 sticker: "" 隐藏）
  stickers: [
    "./assets/stickers/01-xiyangyang.png",
    "./assets/stickers/05-huitailang.png",
    "./assets/stickers/02-lanyangyang.png",
    "./assets/stickers/07-meiyangyang.png",
    "./assets/stickers/04-xiaohuihui.png",
    "./assets/stickers/03-feiyangyang.png",
    "./assets/stickers/06-hongtailang.png",
    "./assets/stickers/08-nuanyangyang.png",
    "./assets/stickers/09-manyangyang.png"
  ],

  // 5. 开场页文案
  landing: {
    yearBadge: "2027 · 02 · 06",
    headline: "新年快乐！",
    motto: ["归零", "更新", "重启", "向上"],
    inputLabel: "输入你的名字，解锁我们的 2026 回忆",
    inputPlaceholder: "输入你的名字或称呼",
    unlockBtnText: "开启我的 2026 记忆",
    soundHint: "建议打开手机声音，体验更佳",
    notFoundHint: "没找到这个称呼哦，试试输入全名或我平时叫你的外号吧"
  },

  // 6. 朋友专属内容列表（可无限增加）
  //    照片字段极简：
  //      - src: 照片路径（横图/竖图自适应不裁切，绝不自动在照片上加日期或地点）
  //      - frontText: (可选) 正面底部你自己想配的字，留空 "" 即为纯留白
  //      - backNote: (可选) 翻转到背面看到的文字，留空 "" 则关闭该张翻面
  //    兑换券字段极简（不想要某人的兑换券可写 voucher: null）：
  //      - title: 什么兑换券（例如 "深夜火锅兑换券"）
  //      - desc: 一行字解释
  //      - onlyFor: 仅限谁使用（例如 "仅限阿澄使用"）
  //      - bg: (可选) 单独给这位朋友换一张背景图，不填则使用 defaultVoucherBg
  friends: [
    {
      id: "01",
      keys: ["阿澄", "澄子", "示例"],
      displayName: "阿澄",
      sender: "老林",
      photos: [
        {
          src: "./assets/photos/memory-1.jpg",
          frontText: "凌晨一点还在沸腾的牛油锅，和聊到嗓子哑掉的废话。",
          backNote:
            "那天你加班到十一点，我本来已经躺下了，结果听见你说突然很想吃辣，抓起羽绒服就出了门。\n\n后来我才想明白，让人觉得暖的从来不是那锅红油，是深夜里不管几点发消息，都知道对面还有人在。"
        },
        {
          // 竖图 + 正面纯留白示例
          src: "./assets/photos/memory-vertical.jpg",
          frontText: "",
          backNote:
            "这张正面特意什么字都没写。\n\n那天傍晚我们并排坐着看海，其实没说几句话，只听见风和浪声，就已经足够治愈一整个夏天。"
        },
        {
          // 仅正面配字、不设背面示例
          src: "./assets/photos/memory-3.jpg",
          frontText: "雨刚停的夜晚，路灯照在积水上，我们谁都没急着先回家。",
          backNote: ""
        },
        {
          src: "./assets/photos/memory-4.jpg",
          frontText: "今年最惬意的一个周日下午，阳光刚好落在蛋糕边上。",
          backNote:
            "谢谢你在今年好几次我快要撑不住的时候，认真听我讲完那些乱七八糟的情绪。\n\n有你这样的朋友，是我 2026 年最走运的事。"
        }
      ],
      letter:
        "翻完这几张底片，才真切地感觉到 2026 已经走到了最后一页。\n\n这一年里你其实悄悄扛下了很多事，有些你跟我吐槽过，有些大概连我也没看出来。但我想认真跟你说一句：这一年你已经做得特别好了，辛苦啦。\n\n新的一年，归零、更新、重启、向上。我不祝你一定要变成多厉害的大人，只希望你睡得着觉、吃得下饭，遇到喜欢的风景就停下来拍一张，遇到委屈的时候别自己硬扛。\n\n2027 羊年，也请继续当我的饭搭子、散步搭子，和随时可以打扰的人吧。",
      voucher: {
        title: "深夜火锅兑换券",
        desc: "2027 年随时召唤我，请你吃顿热乎火锅外加一小时纯倾听。",
        onlyFor: "仅限阿澄使用"
      }
    },
    {
      id: "02",
      keys: ["小夏", "夏夏"],
      displayName: "小夏",
      sender: "老林",
      photos: [
        {
          src: "./assets/photos/memory-4.jpg",
          frontText: "两杯冰美式配一下午天马行空的聊天。",
          backNote: "和你聊天永远不用端着，讲再离谱的脑洞你都能顺着接下去，2027 也要继续约下午茶！"
        },
        {
          src: "./assets/photos/memory-2.jpg",
          frontText: "",
          backNote: "希望 2027 年我们还能一起去一次海边，不用赶行程，吹一整天风。"
        }
      ],
      letter:
        "小夏，2027 元旦快乐！\n\n谢谢你这一年带给我的每一次好心情。每次觉得生活有点乏味的时候，只要跟你见一面、逛逛街喝杯东西，整个人就又能重新充满电。\n\n新的一年祝你钱包鼓鼓、睡眠安稳、想去的城市都能如愿出发，继续自由又明朗地发光呀！",
      voucher: {
        title: "周末探店奶茶券",
        desc: "2027 年随时拉我去你收藏夹里的小店发呆，奶茶甜点我全包。",
        onlyFor: "仅限小夏使用"
      }
    },
    {
      id: "03",
      keys: ["老周", "周哥"],
      displayName: "老周",
      sender: "老林",
      photos: [],
      letter:
        "老周，元旦快乐！\n\n翻了半天相册才发现，咱俩今年居然光顾着见面聊天了，一张正经合照都没拍（2027 必须补上）。\n\n虽然平时话不多、也不太常肉麻，但你今年帮过我的那些忙我都记在心里。新的一年，归零、更新、重启、向上——祝你工作顺心、少熬夜、万事胜意，有空随时出来喝一杯！",
      voucher: {
        title: "烧烤夜宵兑换券",
        desc: "2027 年哪天想放松吹吹牛，发句“出来吗”，烧烤冰啤算我的。",
        onlyFor: "仅限老周使用"
      }
    }
  ]
};
