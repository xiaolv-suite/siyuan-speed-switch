// T-6970（真机反馈）：缩略图空框防护——前导空白块裁剪与视觉空白判定的纯函数行为。
// 背景：日记等文档克隆内容以空段落开头，缩放后整框只剩空白；真机截图出现"有图区的空卡片"。
const test = require("node:test");
const assert = require("node:assert/strict");
const {JSDOM} = require("jsdom");
const {
    isBlankThumbNode,
    trimLeadingBlankThumbNodes,
    hasVisibleThumbContent,
} = require("../src/util.js");

function withDom(fn) {
    const dom = new JSDOM("<!doctype html><body></body>");
    fn(dom.window.document, dom.window);
    dom.window.close();
}

test("thumb blank guard: empty leading paragraphs are trimmed, real content kept", () => {
    withDom((doc) => {
        const root = doc.createElement("div");
        root.innerHTML = "<p><br></p><p>  </p><p>正文开始</p><p>第二段</p>";
        const removed = trimLeadingBlankThumbNodes(root);
        assert.equal(removed, 2, "前导两个空段落应被裁掉");
        assert.equal(root.firstChild.textContent, "正文开始");
        assert.equal(root.children.length, 2);
    });
});

test("thumb blank guard: media-bearing nodes are never treated as blank", () => {
    withDom((doc) => {
        const root = doc.createElement("div");
        root.innerHTML = "<div><img src='x.png'></div><p>文字</p>";
        assert.equal(trimLeadingBlankThumbNodes(root), 0, "含 img 的首块不得裁剪");
        assert.ok(isBlankThumbNode(root.firstChild) === false);
        // 纯媒体文档：无文本但有图，不算空白
        const mediaOnly = doc.createElement("div");
        mediaOnly.innerHTML = "<p><br></p><figure><img src='x.png'></figure>";
        trimLeadingBlankThumbNodes(mediaOnly);
        assert.ok(hasVisibleThumbContent(mediaOnly), "裁掉空段后仅剩图片也应判为有内容");
    });
});

test("thumb blank guard: fully blank content is detected for placeholder fallback", () => {
    withDom((doc) => {
        const blank = doc.createElement("div");
        blank.innerHTML = "<p><br></p><p></p><span> </span>";
        assert.equal(trimLeadingBlankThumbNodes(blank), 3);
        assert.equal(hasVisibleThumbContent(blank), false, "全空白内容必须报告 false，调用方回退标题占位");
        // 病态超长空块：裁剪数有上限，不得死循环
        const many = doc.createElement("div");
        for (let i = 0; i < 100; i++) many.appendChild(doc.createElement("p"));
        assert.equal(trimLeadingBlankThumbNodes(many), 32, "默认上限 32，防病态结构");
    });
});

test("thumb blank guard: text nodes and code/svg/table are handled", () => {
    withDom((doc) => {
        const root = doc.createElement("div");
        root.appendChild(doc.createTextNode("   "));
        const code = doc.createElement("pre");
        code.textContent = "console.log(1)";
        root.appendChild(code);
        assert.equal(trimLeadingBlankThumbNodes(root), 1, "前导空白文本节点裁掉");
        assert.ok(hasVisibleThumbContent(root), "代码块文本算可见内容");
        // 代码块里看似空但含行号空格——textContent 全空且无媒体才算空白
        const svgRoot = doc.createElement("div");
        svgRoot.innerHTML = "<p></p><svg></svg>";
        trimLeadingBlankThumbNodes(svgRoot);
        assert.ok(hasVisibleThumbContent(svgRoot), "svg 判为可见内容");
    });
});

test("thumb blank guard: Protyle 装饰子树（protyle-attr/action/gutters/背景图标）内的 svg 不算可见内容", () => {
    withDom((doc) => {
        const root = doc.createElement("div");
        // 空块只剩 Protyle 装饰节点：折叠箭头/块图标/属性按钮里的 svg 与空文本
        root.innerHTML = '<div class="protyle-attr"><svg><use href="#iconMore"></use></svg></div>'
            + '<div class="protyle-action"><svg></svg></div>'
            + '<div class="protyle-gutters"><svg></svg></div>'
            + '<div class="protyle-background__icon"><svg></svg></div>';
        assert.equal(hasVisibleThumbContent(root), false, "仅装饰子树时必须判空白，回退 compact 占位");
        assert.ok(isBlankThumbNode(root.firstChild), "仅含装饰子树的块自身也应判为空白");
        assert.ok(trimLeadingBlankThumbNodes(root) > 0, "前导装饰块应可被裁剪");
        assert.equal(root.children.length, 0, "装饰块全部裁掉后容器为空");
    });
});

test("thumb blank guard: 空 src / nbsp 的 img 不算可见内容，真实图片与文本仍可见", () => {
    withDom((doc) => {
        for (const src of ["", "   ", "nbsp", "NBSP"]) {
            const root = doc.createElement("div");
            const img = doc.createElement("img");
            if (src !== "") img.setAttribute("src", src);
            root.appendChild(img);
            assert.equal(hasVisibleThumbContent(root), false, `img[src="${src}"] 不应算可见内容`);
            assert.ok(isBlankThumbNode(img), "空 src 图片节点应判空白");
        }
        const realImg = doc.createElement("div");
        realImg.innerHTML = '<div class="protyle-attr"><svg></svg></div><p><img src="assets/x.png"></p>';
        assert.equal(hasVisibleThumbContent(realImg), true, "真实带 src 图片仍算可见内容");
        assert.equal(isBlankThumbNode(realImg.firstChild), true, "装饰块可裁");
        assert.equal(isBlankThumbNode(realImg.lastChild), false, "含真实图片的块不得裁剪");
        const textOnly = doc.createElement("div");
        textOnly.innerHTML = '<div class="protyle-attr"><svg></svg></div><p>正文标题</p>';
        assert.equal(hasVisibleThumbContent(textOnly), true, "正文文本仍算可见内容");
    });
});
