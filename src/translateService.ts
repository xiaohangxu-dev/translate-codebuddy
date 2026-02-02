import * as https from 'https';
import * as crypto from 'crypto';

interface TranslateConfig {
    secretId: string;
    secretKey: string;
    region: string;
}

interface TranslateResult {
    TargetText: string;
    Source: string;
    Target: string;
}

interface TencentCloudResponse {
    Response: TranslateResult & { Error?: { Code: string; Message: string } };
}

function sha256(message: string): string {
    return crypto.createHash('sha256').update(message).digest('hex');
}

function hmacSha256(key: Buffer, message: string): Buffer {
    return crypto.createHmac('sha256', key).update(message).digest();
}

function getDate(timestamp: number): string {
    const date = new Date(timestamp * 1000);
    const year = date.getUTCFullYear();
    const month = ('0' + (date.getUTCMonth() + 1)).slice(-2);
    const day = ('0' + date.getUTCDate()).slice(-2);
    return `${year}-${month}-${day}`;
}

function generateSignature(
    config: TranslateConfig,
    payload: string,
    timestamp: number
): { authorization: string; timestamp: number } {
    const service = 'tmt';
    const host = 'tmt.tencentcloudapi.com';
    const algorithm = 'TC3-HMAC-SHA256';
    const date = getDate(timestamp);

    // 1. 拼接规范请求串
    const httpRequestMethod = 'POST';
    const canonicalUri = '/';
    const canonicalQueryString = '';
    const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:texttranslate\n`;
    const signedHeaders = 'content-type;host;x-tc-action';
    const hashedRequestPayload = sha256(payload);
    const canonicalRequest = `${httpRequestMethod}\n${canonicalUri}\n${canonicalQueryString}\n${canonicalHeaders}\n${signedHeaders}\n${hashedRequestPayload}`;

    // 2. 拼接待签名字符串
    const credentialScope = `${date}/${service}/tc3_request`;
    const hashedCanonicalRequest = sha256(canonicalRequest);
    const stringToSign = `${algorithm}\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`;

    // 3. 计算签名
    const secretDate = hmacSha256(Buffer.from(`TC3${config.secretKey}`), date);
    const secretService = hmacSha256(secretDate, service);
    const secretSigning = hmacSha256(secretService, 'tc3_request');
    const signature = crypto.createHmac('sha256', secretSigning).update(stringToSign).digest('hex');

    // 4. 拼接 Authorization
    const authorization = `${algorithm} Credential=${config.secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return { authorization, timestamp };
}

export async function translate(
    text: string,
    sourceLang: string,
    targetLang: string,
    config: TranslateConfig
): Promise<string> {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({
            SourceText: text,
            Source: sourceLang,
            Target: targetLang,
            ProjectId: 0
        });

        const timestamp = Math.floor(Date.now() / 1000);
        const { authorization } = generateSignature(config, payload, timestamp);

        const options: https.RequestOptions = {
            hostname: 'tmt.tencentcloudapi.com',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Host': 'tmt.tencentcloudapi.com',
                'X-TC-Action': 'TextTranslate',
                'X-TC-Version': '2018-03-21',
                'X-TC-Timestamp': timestamp.toString(),
                'X-TC-Region': config.region,
                'Authorization': authorization
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                try {
                    const response: TencentCloudResponse = JSON.parse(data);
                    if (response.Response.Error) {
                        reject(new Error(`${response.Response.Error.Code}: ${response.Response.Error.Message}`));
                    } else {
                        resolve(response.Response.TargetText);
                    }
                } catch (e) {
                    reject(new Error(`解析响应失败: ${data}`));
                }
            });
        });

        req.on('error', (e) => {
            reject(new Error(`请求失败: ${e.message}`));
        });

        req.write(payload);
        req.end();
    });
}
