/**
 * 作品区数据：新增项目时在 WORKS 里补一条即可，
 * 首页作品区与 /works 页面都从这里读取。
 */

export interface WorkShot {
	src: string;
	alt: string;
	caption: string;
	width: number;
	height: number;
}

export interface WorkStat {
	value: string;
	label: string;
}

export interface WorkHighlight {
	title: string;
	description: string;
}

export interface Work {
	slug: string;
	title: string;
	tagline: string;
	category: string;
	period: string;
	/** 首页作品区用的一句话简介 */
	summary: string;
	description: string;
	/** 在线访问地址 */
	url: string;
	/** 源码仓库，没有时留空字符串 */
	repo: string;
	tech: string[];
	cover: {
		src: string;
		alt: string;
		width: number;
		height: number;
	};
	stats: WorkStat[];
	highlights: WorkHighlight[];
	shots: WorkShot[];
}

export const WORKS: Work[] = [
	{
		slug: "oncesaid-ui",
		title: "Oncesaid UI",
		tagline: "基于 ui-sdk 的 React 组件包",
		category: "组件库 · 设计系统",
		period: "2026",
		summary:
			"基于 ui-sdk 的 React 组件包：50+ 组件、一套主题 token，以及可以直接操作的中后台示例。",
		description:
			"一套中性的主题 token 与交互规范，覆盖表单、导航、弹层、数据展示和中后台场景。项目把组件、主题和真实页面放在同一份文档里：既能查 API，也能直接上手操作，确认它们在真实交互里的样子。",
		url: "https://someoneoncesaid.github.io/ui/",
		repo: "https://github.com/someoneoncesaid/ui",
		tech: ["React 19", "ui-sdk", "TypeScript", "Design Tokens", "Rspress"],
		cover: {
			src: "/works/oncesaid-ui/home.png",
			alt: "Oncesaid UI 文档站首页",
			width: 1440,
			height: 1000,
		},
		stats: [
			{ value: "50+", label: "组件" },
			{ value: "4", label: "色调" },
			{ value: "2", label: "外观" },
			{ value: "1", label: "中后台示例" },
		],
		highlights: [
			{
				title: "覆盖完整的组件",
				description:
					"从基础控件到表单、日期、导航、弹层、数据展示与布局容器，50+ 组件共用一套视觉与状态规则。",
			},
			{
				title: "一套主题 token",
				description:
					"white、paper、ink、klein 四种色调与 light / dark 外观共享同一套语义 token；切换主题时，颜色、圆角和状态会一起变化。",
			},
			{
				title: "真实的中后台示例",
				description:
					"用组件包本身搭出的项目工作台，包含搜索筛选、分页、批量操作、CSV 导出与编辑流程，不是一张静态截图。",
			},
			{
				title: "可访问、可预测",
				description:
					"键盘操作、焦点管理、RTL 与禁用状态沿用 ui-sdk 的行为约定；控件 44px 高、弹层 26px 圆角、内容容器 34px 圆角。",
			},
		],
		shots: [
			{
				src: "/works/oncesaid-ui/components.png",
				alt: "Oncesaid UI 组件总览页面",
				caption: "组件总览：每个示例都可以直接操作。",
				width: 1440,
				height: 1000,
			},
			{
				src: "/works/oncesaid-ui/theme.png",
				alt: "Oncesaid UI 主题系统页面",
				caption: "主题系统：切换色调与外观，token 实时更新。",
				width: 1440,
				height: 1000,
			},
			{
				src: "/works/oncesaid-ui/admin.png",
				alt: "Oncesaid UI 中后台示例页面",
				caption: "中后台示例：搜索、筛选、分页、批量操作与导出。",
				width: 1440,
				height: 1000,
			},
		],
	},
];
