import * as assert from 'assert';

/**
 * 拆分驼峰命名（大驼峰、小驼峰）和下划线命名为单词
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
        result = text
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/([a-zA-Z])(\d)/g, '$1 $2')
            .replace(/(\d)([a-zA-Z])/g, '$1 $2');
    }

    return result.toLowerCase();
}

suite('翻译插件测试', () => {
    suite('splitCamelCase 驼峰拆分', () => {
        test('小驼峰命名', () => {
            assert.strictEqual(splitCamelCase('getUserName'), 'get user name');
            assert.strictEqual(splitCamelCase('requestBody'), 'request body');
            assert.strictEqual(splitCamelCase('mysqlRequest'), 'mysql request');
        });

        test('大驼峰命名', () => {
            assert.strictEqual(splitCamelCase('GetUserName'), 'get user name');
            assert.strictEqual(splitCamelCase('RequestBody'), 'request body');
            assert.strictEqual(splitCamelCase('MysqlRequest'), 'mysql request');
        });

        test('下划线命名', () => {
            assert.strictEqual(splitCamelCase('get_user_name'), 'get user name');
            assert.strictEqual(splitCamelCase('request_body'), 'request body');
            assert.strictEqual(splitCamelCase('MYSQL_REQUEST'), 'mysql request');
        });

        test('连续大写字母', () => {
            assert.strictEqual(splitCamelCase('XMLParser'), 'xml parser');
            assert.strictEqual(splitCamelCase('HTTPRequest'), 'http request');
            assert.strictEqual(splitCamelCase('getHTTPResponse'), 'get http response');
        });

        test('包含数字', () => {
            assert.strictEqual(splitCamelCase('user123'), 'user 123');
            assert.strictEqual(splitCamelCase('get2ndUser'), 'get 2 nd user');
        });

        test('普通文本（不是标识符）应原样返回', () => {
            // 注释文本
            assert.strictEqual(
                splitCamelCase('// Request mysql request body.'),
                '// Request mysql request body.'
            );
            // 带空格的文本
            assert.strictEqual(
                splitCamelCase('Request mysql request body'),
                'Request mysql request body'
            );
            // 中文
            assert.strictEqual(splitCamelCase('获取用户'), '获取用户');
            // 带标点
            assert.strictEqual(splitCamelCase('hello, world'), 'hello, world');
        });

        test('单个单词', () => {
            assert.strictEqual(splitCamelCase('request'), 'request');
            assert.strictEqual(splitCamelCase('Request'), 'request');
            assert.strictEqual(splitCamelCase('REQUEST'), 'request');
        });
    });
});
