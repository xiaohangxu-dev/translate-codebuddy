import * as vscode from 'vscode';
import { translate } from './translateService';

let hoverDisposable: vscode.Disposable | undefined;
let lastTranslation: { range: vscode.Range; result: string } | undefined;

function getConfig() {
    const config = vscode.workspace.getConfiguration('translate');
    return {
        secretId: config.get<string>('secretId') || '',
        secretKey: config.get<string>('secretKey') || '',
        region: config.get<string>('region') || 'ap-guangzhou'
    };
}

function validateConfig(config: ReturnType<typeof getConfig>): boolean {
    if (!config.secretId || !config.secretKey) {
        vscode.window.showErrorMessage(
            '请先配置腾讯云 SecretId 和 SecretKey',
            '打开设置'
        ).then(selection => {
            if (selection === '打开设置') {
                vscode.commands.executeCommand('workbench.action.openSettings', 'translate');
            }
        });
        return false;
    }
    return true;
}

/**
 * 拆分驼峰命名（大驼峰、小驼峰）和下划线命名为单词
 * getUserName -> get User Name
 * GetUserName -> Get User Name
 * get_user_name -> get user name
 * GET_USER_NAME -> GET USER NAME
 */
function splitCamelCase(text: string): string {
    // 检测是否是纯英文标识符（可能是驼峰或下划线命名）
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(text)) {
        return text;
    }

    let result = text;

    // 处理下划线命名
    if (text.includes('_')) {
        result = text.replace(/_/g, ' ');
    } else {
        // 处理驼峰命名
        // 在大写字母前插入空格（但不在开头）
        result = text
            // 处理连续大写字母后跟小写字母的情况，如 XMLParser -> XML Parser
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
            // 处理小写字母后跟大写字母的情况，如 getUserName -> get User Name
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            // 处理数字
            .replace(/([a-zA-Z])(\d)/g, '$1 $2')
            .replace(/(\d)([a-zA-Z])/g, '$1 $2');
    }

    return result.toLowerCase();
}

function clearHover() {
    if (hoverDisposable) {
        hoverDisposable.dispose();
        hoverDisposable = undefined;
    }
    lastTranslation = undefined;
}

function registerHoverProvider(editor: vscode.TextEditor, selection: vscode.Selection, result: string) {
    clearHover();
    
    lastTranslation = { range: new vscode.Range(selection.start, selection.end), result };
    
    hoverDisposable = vscode.languages.registerHoverProvider('*', {
        provideHover(document, position) {
            if (!lastTranslation) {
                return null;
            }
            
            if (document.uri.toString() !== editor.document.uri.toString()) {
                return null;
            }
            
            if (!lastTranslation.range.contains(position)) {
                return null;
            }
            
            const markdown = new vscode.MarkdownString();
            markdown.isTrusted = true;
            markdown.supportHtml = true;
            
            markdown.appendMarkdown(`**翻译结果**\n\n`);
            markdown.appendMarkdown(`${lastTranslation.result}\n\n`);
            markdown.appendMarkdown(`---\n\n`);
            markdown.appendMarkdown(`[复制](command:translate.copy) · [替换](command:translate.replace)`);
            
            return new vscode.Hover(markdown, lastTranslation.range);
        }
    });

    // 触发 hover 显示
    vscode.commands.executeCommand('editor.action.showHover');
}

async function doTranslate() {
    const config = getConfig();
    if (!validateConfig(config)) {
        return;
    }

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showWarningMessage('没有打开的编辑器');
        return;
    }

    const selection = editor.selection;
    const text = editor.document.getText(selection);

    if (!text) {
        vscode.window.showWarningMessage('请先选中要翻译的文本');
        return;
    }

    const statusBarItem = vscode.window.setStatusBarMessage('$(sync~spin) 正在翻译...');

    try {
        // 拆分驼峰命名
        const processedText = splitCamelCase(text);
        
        const result = await translate(processedText, 'en', 'zh', {
            secretId: config.secretId,
            secretKey: config.secretKey,
            region: config.region
        });

        statusBarItem.dispose();
        registerHoverProvider(editor, selection, result);
    } catch (error) {
        statusBarItem.dispose();
        const errorMessage = error instanceof Error ? error.message : String(error);
        registerHoverProvider(editor, selection, `翻译失败: ${errorMessage}`);
    }
}

export function activate(context: vscode.ExtensionContext) {
    console.log('腾讯云翻译插件已激活');

    const translateCmd = vscode.commands.registerCommand('translate.translate', doTranslate);

    const copyCmd = vscode.commands.registerCommand('translate.copy', async () => {
        if (lastTranslation) {
            await vscode.env.clipboard.writeText(lastTranslation.result);
            vscode.window.setStatusBarMessage('已复制到剪贴板', 2000);
            clearHover();
        }
    });

    const replaceCmd = vscode.commands.registerCommand('translate.replace', async () => {
        const editor = vscode.window.activeTextEditor;
        if (editor && lastTranslation) {
            await editor.edit(editBuilder => {
                editBuilder.replace(lastTranslation!.range, lastTranslation!.result);
            });
            clearHover();
        }
    });

    // 选择变化时清除 hover
    const selectionChange = vscode.window.onDidChangeTextEditorSelection((e) => {
        if (lastTranslation && !e.selections[0].isEmpty) {
            const newRange = new vscode.Range(e.selections[0].start, e.selections[0].end);
            if (!newRange.isEqual(lastTranslation.range)) {
                clearHover();
            }
        }
    });

    context.subscriptions.push(translateCmd, copyCmd, replaceCmd, selectionChange);
}

export function deactivate() {
    clearHover();
}
