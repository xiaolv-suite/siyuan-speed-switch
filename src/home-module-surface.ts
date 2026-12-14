// 工作台表面退役后的 Home Module 注册策略。
//
// 背景：小驴雷切旧版 Bento 工作台已按 Plan A 下线（统一收口到小驴罗盘），
// 本插件不再存在能承载/渲染第三方组件的 home 表面。旧实现返回空函数会让
// 提供方（如小驴人脉）误以为注册成功，属于静默空实现（跨插件走查 P1）。
//
// GH3：对外桥不再声明 registerHomeModule 能力，改报 homeModule.retired，
// 提供方先按能力协商再决定是否注册；本文件仍保留显式拒绝，供旧调用方在
// 未协商时得到稳定的 HOME_SURFACE_RETIRED，而不是伪装成功。
//
// 这里保持**显式拒绝**：抛出带稳定 code / moduleId 的错误，让调用方的
// registerRaikiriModuleSafely 捕获并输出警告，而不是假装成功。若未来恢复
// home 表面或迁移到罗盘，应在此接入真实注册，而不是恢复空函数。

export const HOME_MODULE_RETIRED_CODE = "HOME_SURFACE_RETIRED";
/** 对外能力名：旧雷切在 capabilities 中声明它，表示可接收 Home Module 注册。 */
export const HOME_MODULE_CAPABILITY = "registerHomeModule";
/** 对外能力名：工作台退役标记；存在它时提供方不得调用 registerHomeModule。 */
export const HOME_MODULE_RETIRED_CAPABILITY = "homeModule.retired";

export interface HomeModuleRegistrationLike {
    moduleId?: unknown;
    title?: unknown;
}

export class HomeSurfaceRetiredError extends Error {
    public readonly code = HOME_MODULE_RETIRED_CODE;
    public readonly moduleId: string;

    constructor(moduleId: string) {
        super(
            `小驴雷切工作台表面已下线（${HOME_MODULE_RETIRED_CODE}），`
            + `模块「${moduleId || "unknown"}」未注册；请迁移到小驴罗盘或等待新表面接入`,
        );
        this.name = "HomeSurfaceRetiredError";
        this.moduleId = moduleId;
    }
}

/**
 * 显式拒绝一次 Home Module 注册。永远抛错，不返回可被误认为成功的句柄。
 * @param options 提供方传入的注册参数（仅用于回执定位，本插件不保存其内容）
 */
export function rejectRetiredHomeModule(options: HomeModuleRegistrationLike | null | undefined): never {
    const raw = options && typeof options === "object" ? options.moduleId : "";
    const moduleId = typeof raw === "string" ? raw.trim().slice(0, 64) : "";
    throw new HomeSurfaceRetiredError(moduleId);
}
