/** 作品页与首页精选作品共用的数据。 */
export interface Work {
	slug: string;
	title: string;
	category: string;
	period: string;
	summary: string;
	url?: string;
	repo?: string;
	tech: string[];
	cover: {
		src: string;
		alt: string;
		width: number;
		height: number;
	};
}

export const WORKS: Work[] = [
	{
		slug: "oncesaid-ui",
		title: "Oncesaid UI",
		category: "组件库 · 设计系统",
		period: "2026",
		summary: "基于 ui-sdk 的 React 组件库，提供 50 多个组件、可切换的主题和可交互的中后台示例。",
		url: "https://someoneoncesaid.github.io/ui/",
		repo: "https://github.com/someoneoncesaid/ui",
		tech: ["React 19", "ui-sdk", "TypeScript", "Design Tokens", "Rspress"],
		cover: {
			src: "/works/oncesaid-ui/home.png",
			alt: "Oncesaid UI 文档站首页",
			width: 1440,
			height: 1000,
		},
	},
	{
		slug: "claw-mail",
		title: "Claw Mail",
		category: "桌面应用 · 邮件客户端",
		period: "2026",
		summary: "通过本机 mail-cli 接入 Claw 邮箱，支持三栏阅读、邮件搜索和自定义自动回复。",
		tech: ["Electron", "React", "Oncesaid UI"],
		cover: {
			src: "/works/claw-mail/inbox.webp",
			alt: "Claw Mail 演示邮箱，左侧是文件夹，中间是邮件列表，右侧是邮件正文",
			width: 1440,
			height: 940,
		},
	},
	{
		slug: "dsh-media",
		title: "DSH Media",
		category: "DeepSeek Harness 插件 · 内容创作",
		period: "2026",
		summary: "用画布串联选题素材、母稿和图文制作，再把成稿分发到多个平台。",
		tech: ["DeepSeek Harness", "React", "Oncesaid UI"],
		cover: {
			src: "/works/dsh-media/workbench.webp",
			alt: "DSH Media 工作台的图卡样式页面，展示 DSH 更新解读模板与图卡预览",
			width: 1460,
			height: 1640,
		},
	},
];
