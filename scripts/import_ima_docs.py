# -*- coding: utf-8 -*-
"""把 ima 知识库「教招考试职业教育」中已收录的官方政策网页导入本站。

流程：
  1. 按知识库条目给出的官方 source_path 抓取网页，原始 HTML 备份到 scripts/source_docs/ima/；
  2. 只做正文提取与排版（不改写、不杜撰官方文件内容），
     生成 public/documents/policies/<目录ID>.html；
  3. 生成 scripts/generated/ima_sections.json（章节数据）与 ima_meta.json（核实元数据），
     供 build_catalog.py / build_data.py 回填目录与政策详情页。

原则：来源网址、发布机关、文号、日期一律以官方网页与知识库条目原文为准；
无法核实的字段保持「待核实」，不猜测。
"""
import os
import re
import json
import html
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'scripts', 'source_docs', 'ima')
OUT_HTML = os.path.join(ROOT, 'public', 'documents', 'policies')
GEN = os.path.join(ROOT, 'scripts', 'generated')
for d in (RAW, OUT_HTML, GEN):
    os.makedirs(d, exist_ok=True)

# 目录ID -> 知识库条目（id/正式名称/发布机关/文号/日期/官方网址/资料性质）
DOCS = [
    dict(cid='P-35', name='中华人民共和国职业教育法（2022年修订）',
         dept='全国人民代表大会常务委员会', docno='', date='2022-04-20',
         url='https://www.moe.gov.cn/jyb_sjzl/sjzl_zcfg/zcfg_jyfl/202204/t20220421_620064.html',
         kind='law', media='weburl_b048680260a9d597cfb6cbc921e67a09_166ea96047460843ddfba409d97b10967500455764568972'),
    dict(cid='P-36', name='国务院关于印发国家职业教育改革实施方案的通知',
         dept='国务院', docno='国发〔2019〕4号', date='2019-01-24',
         url='https://www.gov.cn/zhengce/content/2019-02/13/content_5365341.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_29198b25dd287e7d463a95e26f0e66b57500455764568972'),
    dict(cid='P-22', name='关于推动现代职业教育高质量发展的意见',
         dept='中共中央办公厅 国务院办公厅', docno='', date='2021-10-12',
         url='https://www.gov.cn/zhengce/2021-10/12/content_5642120.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_7a3562e839c06c0735eacc8dce62a8f47500455764568972'),
    dict(cid='P-38', name='关于深化现代职业教育体系建设改革的意见',
         dept='中共中央办公厅 国务院办公厅', docno='', date='2022-12-21',
         url='https://www.gov.cn/gongbao/content/2023/content_5736711.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_d25c868845506c6981a47b1dc99b68837500455764568972'),
    dict(cid='P-21', name='国务院办公厅关于深化产教融合的若干意见',
         dept='国务院办公厅', docno='国办发〔2017〕95号', date='2017-12-19',
         url='https://www.gov.cn/zhengce/content/2017-12/19/content_5248564.htm',
         kind='policy',
         source_note='成文日期 2017年12月5日，2017年12月19日公开发布。ima 知识库所存为教育部转载的新华社报道稿（原链接已失效），本站改用中国政府网官方全文，更完整。',
         media='weburl_b048680260a9d597cfb6cbc921e67a09_79712e65afed1993969fd05c3827e27a7500455764568972'),
    dict(cid='P-31', name='教育部办公厅关于加快推进现代职业教育体系建设改革重点任务的通知',
         dept='教育部办公厅', docno='教职成厅函〔2023〕20号', date='2023-07-07',
         url='https://www.gov.cn/zhengce/zhengceku/202307/content_6892671.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_e452d0c7bb14d82648b737c2c36aaa7f7500455764568972'),
    dict(cid='P-29', name='教育部办公厅关于开展市域产教联合体建设的通知',
         dept='教育部办公厅', docno='教职成厅函〔2023〕15号', date='2023-04-20',
         url='https://www.gov.cn/zhengce/zhengceku/2023-04/22/content_5752652.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_b3af7928b9b6daa872a4541368b7f6bd7500455764568972'),
    dict(cid='P-33', name='教育部办公厅关于加强市域产教联合体建设的通知',
         dept='教育部办公厅', docno='教职成厅函〔2024〕20号', date='2024-10-21',
         url='https://www.gov.cn/zhengce/zhengceku/202411/content_6986632.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_07e8ceaee15a69a86f45042a4e9ccc467500455764568972'),
    dict(cid='P-34', name='职业教育产教融合赋能提升行动实施方案（2023—2025年）',
         dept='国家发展改革委等部门', docno='发改社会〔2023〕699号', date='2023-06-08',
         url='https://www.gov.cn/zhengce/zhengceku/202306/content_6886061.htm',
         kind='policy', pdf='documents/policies/P-34-方案全文.pdf',
         pdf_url='https://www.gov.cn/zhengce/zhengceku/202306/P020230613387957242656.pdf',
         source_note='中国政府网页面正文仅为印发通知，《实施方案》全文在官方 PDF 附件中；本站同时保留通知页、方案网页备份与原始 PDF。',
         media='weburl_b048680260a9d597cfb6cbc921e67a09_94246092aad76db8d35f42677bda2c157500455764568972'),
    dict(cid='P-30', name='关于实施中国特色高水平高职学校和专业建设计划（2025—2029年）的通知',
         dept='教育部 财政部', docno='', date='2025-02-19',
         url='https://www.eol.cn/zhengce/wenjian/202502/t20250219_2655130.shtml',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_8bd05e1c98b969fea23a4fc91e2927a07500455764568972'),
    dict(cid='P-37', name='教育部关于深化职业教育教学关键要素改革的意见',
         dept='教育部', docno='教职成〔2026〕1号', date='2026-02-04',
         url='https://www.gov.cn/zhengce/zhengceku/202602/content_7057852.htm',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_d5bd66c289314db9d401fa420bb63b7b7500455764568972'),
    dict(cid='P-39', name='教育部等九部门关于办好2026年职业教育活动周的通知',
         dept='教育部等九部门', docno='教职成函〔2026〕4号', date='2026-04-29',
         url='http://www.moe.gov.cn/srcsite/A07/s7055/202604/t20260430_1435284.html',
         kind='policy', media='weburl_b048680260a9d597cfb6cbc921e67a09_b50a539dac7426199d9c1f2c31dcdb477500455764568972'),
    dict(cid='P-41', name='教育部关于印发《高等职业学校办学能力评价实施方案（2025—2030年）》的通知',
         dept='教育部', docno='教督〔2025〕1号', date='2025-01-21',
         url='https://ghddc.qzct.net/2025/0729/c293a56512/page.htm',
         kind='policy', source_note='高校转载页面，非部委官网域名；内容以教育部文件为准',
         media='weburl_b048680260a9d597cfb6cbc921e67a09_6fe4bfd594d04b58fdecde539c959ebd7500455764568972'),
    dict(cid='P-28', name='2025职业教育改革与发展报告',
         dept='中国职业技术教育网', docno='', date='2025-12-30',
         url='https://www.chinazy.org/info/1006/21072.htm',
         kind='report', source_note='行业发展报告，不是法律法规；发布主体为行业媒体/研究机构',
         media='weburl_b048680260a9d597cfb6cbc921e67a09_5e9f91f387248e50403e8d7c9749e5a27500455764568972'),
    # ---------------- 以下 27 份为 ima 知识库未收录、经联网核实的官方原文（2026-12 补充） ----------------
    dict(cid='P-01', name='关于进一步加强和改进职业院校学生心理健康工作的通知',
         dept='教育部职业教育与成人教育司', docno='教职成司函〔2023〕21号', date='2023-07-17',
         url='https://xlzx.cqnu.edu.cn/nr.jsp?urltype=news.NewsContentUrl&wbtreeid=1546&wbnewsid=7947&archive=0',
         kind='policy', media='',
         source_note='教育部职成司原文以PDF形式下发（河南省教育厅公开附件：https://oss.henan.gov.cn/typtfile/20230804/591b03e3dfd44328b905ca379ef8d928.pdf，扫描件无文字层）；本页正文按重庆师范大学学生心理健康教育与咨询中心转载的全文录入，并校正转载页面的明显OCR错字（如「学握→掌握」「千预→干预」「平合→平台」），不改写文意。',
         fixes=[('学握', '掌握'), ('〞', '”'), ('范国', '范围'), ('千预', '干预'), ('期问', '期间'),
                ('一院系', '—院系'), ('一班级', '—班级'), ('一宿舍', '—宿舍'), ('—生一策', '一生一策'),
                ('比賽', '比赛'), ('平合', '平台'), ('配各', '配备')],
         start_marker='通知具体如下', end_marker='重庆师范大学'),
    dict(cid='P-02', name='关于加强新时代高技能人才队伍建设的意见',
         dept='中共中央办公厅 国务院办公厅', docno='', date='2022-10-07',
         url='https://www.gov.cn/zhengce/2022-10/07/content_5716030.htm',
         kind='policy', media=''),
    dict(cid='P-03', name='关于实施职业教育现场工程师专项培养计划的通知',
         dept='教育部办公厅等五部门', docno='教职成厅〔2022〕2号', date='2022-09-15',
         url='https://www.moe.gov.cn/srcsite/A07/s7055/202211/t20221104_932353.html',
         kind='policy', media=''),
    dict(cid='P-04', name='高技能领军人才培育计划',
         dept='人力资源社会保障部等七部门', docno='人社部发〔2024〕29号', date='2024-01-30',
         url='https://www.gov.cn/zhengce/zhengceku/202402/content_6930751.htm',
         kind='policy', media=''),
    dict(cid='P-05', name='大国工匠人才培育工程实施办法（试行）',
         dept='中华全国总工会', docno='总工发〔2024〕1号', date='2024-01-03',
         url='https://www.gzgh.org.cn/profile/upload/2025/12/12/02473bb9-f669-46b1-b500-2d08f8162660.pdf',
         kind='policy', media='', pdf_only=True,
         pdf='documents/policies/P-05-办法全文.pdf', pdf_url='https://www.gzgh.org.cn/profile/upload/2025/12/12/02473bb9-f669-46b1-b500-2d08f8162660.pdf',
         source_note='中华全国总工会文件（总工发〔2024〕1号），据广州市总工会公开的官方PDF文本备份提取；PDF页面水印已滤除，正文按原文顺序保留。',
         pdf_title='大国工匠人才培育工程实施办法（试行）'),
    dict(cid='P-06', name='本科层次职业教育专业设置管理办法（试行）的通知',
         dept='教育部办公厅', docno='教职成厅〔2021〕1号', date='2021-01-22',
         url='https://www.moe.gov.cn/srcsite/A07/zcs_zhgg/202101/t20210129_511682.html',
         kind='policy', media=''),
    dict(cid='P-07', name='本科层次职业学校设置标准（试行）',
         dept='教育部', docno='教发〔2021〕1号', date='2021-01-26',
         url='http://www.hyjsxy.com/jjjc/info/news-13065.html',
         kind='policy', media='',
         source_note='教育部文件（教发〔2021〕1号），正文据公开转载的全文录入（含第一条至第十一条完整内容），仅去除网页导航与排版空格。'),
    dict(cid='P-08', name='关于印发《全国职业教育教师企业实践基地管理办法（试行）》的通知',
         dept='教育部办公厅', docno='教师厅〔2023〕4号', date='2023-12-19',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/202312/t20231229_1096641.html',
         kind='policy', media=''),
    dict(cid='P-09', name='教育部等四部门关于印发《职业学校兼职教师管理办法》的通知',
         dept='教育部等四部门', docno='教师〔2023〕9号', date='2023-08-29',
         url='https://www.moe.gov.cn/srcsite/A10/s7151/202310/t20231030_1088124.html',
         kind='policy', media=''),
    dict(cid='P-10', name='教育部办公厅关于进一步加强全国职业院校教师教学创新团队建设的通知',
         dept='教育部办公厅', docno='教师厅函〔2022〕21号', date='2022-09-20',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/202210/t20221011_668830.html',
         kind='policy', media=''),
    dict(cid='P-11', name='关于在院校实施"学历证书+若干职业技能等级证书"制度试点方案的通知',
         dept='教育部等四部门', docno='教职成〔2019〕6号', date='2019-04-04',
         url='https://www.moe.gov.cn/srcsite/A07/moe_953/201904/t20190415_378129.html',
         kind='policy', media=''),
    dict(cid='P-12', name='关于做好职业教育国家学分银行建设相关工作的通知',
         dept='教育部职业教育与成人教育司', docno='教职成司函〔2020〕9号', date='2020-03-30',
         url='https://www.ouchn.edu.cn/News/zcsd/e6def87f71dc4330840acc4d2c98af6d.htm',
         kind='policy', media='',
         source_note='据国家开放大学时讯网公开转载全文录入（教育部职成司函〔2020〕9号）。'),
    dict(cid='P-13', name='职业学校学生实习管理规定（2021年修订）',
         dept='教育部等八部门', docno='教职成〔2021〕4号', date='2021-12-31',
         url='https://jyt.zj.gov.cn/art/2023/8/21/art_1229679379_58940646.html',
         kind='policy', media='',
         source_note='教育部等八部门《职业学校学生实习管理规定》全文（教育部通知附件），据浙江省教育厅公开的附件全文页录入。'),
    dict(cid='P-14', name='关于印发加强和改进新时代中国特色企业新型学徒制工作方案',
         dept='人力资源社会保障部办公厅', docno='人社厅发〔2022〕62号', date='2022-12-26',
         url='https://chinajob.mohrss.gov.cn/h5/c/2023-01-30/367124.shtml',
         kind='policy', media='',
         source_note='人社部中国就业网公开全文（人社厅发〔2022〕62号，2023-01-30发布）。'),
    dict(cid='P-15', name='教育部等九部门关于办好2025年职业教育活动周的通知',
         dept='教育部等九部门', docno='教职成函〔2025〕3号', date='2025-04-30',
         url='https://www.moe.gov.cn/srcsite/A07/s7055/202505/t20250509_1189964.html',
         kind='policy', media=''),
    dict(cid='P-16', name='关于印发《深化新时代职业教育"双师型"教师队伍建设改革实施方案》的通知',
         dept='教育部等四部门', docno='教师〔2019〕6号', date='2019-10-18',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/201910/t20191016_403867.html',
         kind='policy', media=''),
    dict(cid='P-17', name='教育部办公厅关于做好职业教育"双师型"教师认定工作的通知',
         dept='教育部办公厅', docno='教师厅〔2022〕2号', date='2022-10-28',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/202210/t20221027_672715.html',
         kind='policy', media=''),
    dict(cid='P-18', name='国家级职业教育教师和校长培训基地管理办法（试行）',
         dept='教育部办公厅', docno='教师厅〔2023〕5号', date='2023-12-19',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/202312/t20231229_1096642.html',
         kind='policy', media=''),
    dict(cid='P-19', name='关于实施职业院校教师素质提高计划（2021—2025年）的通知',
         dept='教育部 财政部', docno='教师函〔2021〕6号', date='2021-08-04',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/202108/t20210817_551814.html',
         kind='policy', media=''),
    dict(cid='P-20', name='教育部办公厅关于开展职业教育教师队伍能力提升行动的通知',
         dept='教育部办公厅', docno='教师厅函〔2022〕8号', date='2022-05-24',
         url='https://www.moe.gov.cn/srcsite/A10/s7034/202205/t20220523_629603.html',
         kind='policy', media=''),
    dict(cid='P-23', name='关于实施中国特色高水平高职学校和专业建设计划的意见',
         dept='教育部 财政部', docno='教职成〔2019〕5号', date='2019-04-01',
         url='https://www.moe.gov.cn/srcsite/A07/moe_737/s3876_qt/201904/t20190402_376471.html',
         kind='policy', media=''),
    dict(cid='P-24', name='教育部关于职业院校专业人才培养方案制订与实施工作的指导意见',
         dept='教育部', docno='教职成〔2019〕13号', date='2019-06-19',
         url='https://www.moe.gov.cn/srcsite/A07/moe_953/201906/t20190618_386287.html',
         kind='policy', media='',
         source_note='教育部官网原文（教职成〔2019〕13号，成文日期 2019年6月5日，发布页面标注 2019年6月19日）。',
         start_marker='各省、自治区、直辖市教育厅（教委）',
         end_marker='教育部职业教育与成人教育司负责人就'),
    dict(cid='P-25', name='职业院校教材管理办法',
         dept='教育部', docno='教材〔2019〕3号', date='2019-12-16',
         url='https://www.gov.cn/zhengce/zhengceku/2020-01/07/content_5467235.htm',
         kind='policy', media='',
         source_note='《职业院校教材管理办法》为教育部印发三个教材管理办法之一（教材〔2019〕3号），本页仅截取该办法全文。',
         start_marker='规范和加强职业院校教材管理', end_marker='加强普通高等学校'),
    dict(cid='P-26', name='关于深化产业工人队伍建设改革的意见',
         dept='中共中央 国务院', docno='', date='2024-10-12',
         url='https://www.gov.cn/zhengce/202410/content_6981895.htm',
         kind='policy', media=''),
    dict(cid='P-27', name='教育部办公厅关于进一步完善高职院校分类考试工作的通知',
         dept='教育部办公厅', docno='教学厅函〔2021〕36号', date='2021-11-17',
         url='https://www.moe.gov.cn/srcsite/A15/s7063/202201/t20220129_596842.html',
         kind='policy', media=''),
    dict(cid='P-32', name='2025年世界职业院校技能大赛实施方案',
         dept='教育部', docno='教职成函〔2025〕4号', date='2025-06-09',
         url='https://www.moe.gov.cn/srcsite/A07/s7055/202506/t20250617_1194543.html',
         kind='policy', media=''),
    dict(cid='P-40', name='中国职业教育白皮书（2026年10月）',
         dept='中华人民共和国教育部', docno='', date='2026-10-17',
         url='https://www.hzpt.edu.cn/_upload/article/files/d7/68/872ad97344e0b2c1994ab3b2e45d/18d6c934-7446-4675-b48b-d830fee2052d.pdf',
         kind='whitepaper', media='', pdf_only=True,
         pdf='documents/policies/P-40-白皮书.pdf', pdf_url='https://www.hzpt.edu.cn/_upload/article/files/d7/68/872ad97344e0b2c1994ab3b2e45d/18d6c934-7446-4675-b48b-d830fee2052d.pdf',
         source_note='教育部在2026世界职业技术教育发展大会发布的《中国职业教育白皮书（2026年10月）》，据杭州职业技术学院公开的全文PDF备份提取；目录页圆点与页眉页脚已滤除，正文按原顺序保留。',
         pdf_title='中国职业教育白皮书'),
]

NOISE = ('ICP备', '公网安备', '网站标识码', '版权所有', 'Copyright', '登录', '注册',
         '责任编辑', '扫一扫', '分享', '打印', '关闭窗口', '上一篇', '下一篇',
         '京ICP', '人 民 网', '相关链接', '相关稿件', '返回顶部', '网站地图',
         '字体：', '【字体', '来源：', '浏览次数', '打印本页', '我要纠错',
         '首页 >', '当前位置', '索 引 号', '主题分类', '发文机关', '成文日期',
         '标　　题', '发文字号', '发布日期', '信息名称', '信息索引', '生成日期',
         '发文机构', '信息类别', '内容概述', '时 效 性', 'Languages', '教育在线',
         '中国教育在线', '扫一扫分享', '分享到：', '上一篇：', '下一篇：', '微信',
         '手机版', '客户端', '新闻热线', '违法和不良信息举报', '设为首页', '加入收藏',
         '政府门户网站', '政策资讯详情')

CJK_SQUEEZE = [
    (re.compile(r'(?<=[\u4e00-\u9fa5])[ \t]+(?=[\u4e00-\u9fa5])'), ''),
    (re.compile(r'(?<=[\u4e00-\u9fa5])[ \t]+(?=[，。；：、）】」》！？“「《（])'), ''),
    (re.compile(r'(?<=[（【「《，。；：、！？”」》）])[ \t]+(?=[\u4e00-\u9fa5])'), ''),
]


def squeeze(s):
    """去掉PDF/OCR文本中汉字之间、标点旁多余的排版空格。"""
    for pat, rep in CJK_SQUEEZE:
        s = pat.sub(rep, s)
    return s

ARTICLE_RE = re.compile(r'(?=第[一二三四五六七八九十百零〇\d]+条\s)')
CHAPTER_RE = re.compile(r'^第[一二三四五六七八九十百零〇\d]+章\s*\S')

# 正文容器候选：id 或 class 关键字
CONTAINER_RE = re.compile(
    r'<div\b[^>]*?(?:id|class)="[^"]*(?:UCAP-CONTENT|TRS_Editor|trs_editor_view|'
    r'article[-_]?content|v_news_content|zoom|content_body|articleCon|detail[-_]?content|'
    r'news_content|xl_content|main_content|pages_content|article)[^"]*"[^>]*>', re.I)

TAG_RE = re.compile(r'<[^>]+>')
P_RE = re.compile(r'<(p|div|h[1-6]|li|tr)\b[^>]*>(.*?)</\1>', re.I | re.S)


def strip_tags(s):
    s = re.sub(r'<(script|style|noscript)\b[^>]*>.*?</\1>', ' ', s, flags=re.I | re.S)
    s = re.sub(r'<br\s*/?>|</p>|</div>|</li>|</h[1-6]>|</tr>', '\n', s, flags=re.I)
    s = TAG_RE.sub('', s)
    s = html.unescape(s)
    s = s.replace('\u3000', ' ').replace('\xa0', ' ').replace('\u200b', '')
    s = re.sub(r'[ \t]+', ' ', s)
    return '\n'.join(x.strip() for x in s.split('\n') if x.strip())


def container_slice(s):
    """取最可能的正文容器：优先 id=UCAP-CONTENT，其次按候选块中文字符量最多者。"""
    m = re.search(r'<div\b[^>]*id="UCAP-CONTENT"[^>]*>', s, re.I)
    if m:
        start = m.end()
        depth = 1
        for t in re.finditer(r'</?div\b[^>]*>', s[start:], re.I):
            depth += 1 if t.group(0).startswith('<div') or t.group(0).lower().startswith('<div') else -1
            if depth == 0:
                return s[start:start + t.start()]
        return s[start:start + 60000]
    best, best_score = s, -1
    for m in CONTAINER_RE.finditer(s):
        start = m.end()
        depth = 1
        end = min(len(s), start + 120000)
        for t in re.finditer(r'</?div\b[^>]*>', s[start:end], re.I):
            depth += -1 if t.group(0).startswith('</') else 1
            if depth == 0:
                end = start + t.start()
                break
        block = s[start:end]
        score = len(re.findall(r'[\u4e00-\u9fa5]', strip_tags(block)))
        # 太短的块不考虑，避免选到导航
        if score > best_score and score > 300:
            best_score, best = score, block
    return best


def paragraphs(raw):
    txt = container_slice(raw)
    parts = []
    for m in P_RE.finditer(txt):
        t = strip_tags(m.group(2)).strip()
        t = re.sub(r'\s*\n\s*', ' ', t)
        if not t or len(t) < 4:
            continue
        if any(n in t for n in NOISE):
            continue
        if len(re.findall(r'[\u4e00-\u9fa5]', t)) < 2:
            continue
        parts.append(t)
    # 去重相邻重复（网页常有 PC/移动两份正文）
    out = []
    for t in parts:
        if out and out[-1] == t:
            continue
        out.append(t)
    if len(out) < 5:
        for t in strip_tags(txt).split('\n'):
            t = t.strip()
            if len(t) > 8 and not any(n in t for n in NOISE):
                out.append(t)
    # 全文重复段落去重（保留首次出现）
    seen, uniq = set(), []
    for t in out:
        key = re.sub(r'\s+', '', t)
        if key in seen:
            continue
        seen.add(key)
        uniq.append(t)
    return normalize(uniq)


def normalize(paras):
    """清洗导航行、拆分合并的法条、合并网页切碎的短行。只做排版，不改写文字。"""
    cleaned = []
    for t in paras:
        cn = len(re.findall(r'[\u4e00-\u9fa5]', t))
        if cn < 4 and not re.match(r'^第[一二三四五六七八九十百零〇\d]+[条章]', t):
            continue
        # 纯导航短行（无句读、无编号）
        if len(t) <= 20 and not re.search(r'[。；：，、？！]', t) and not HEAD_RE.match(t):
            continue
        cleaned.append(t)
    # 拆分被网页合并到一个段落里的多条法条
    split = []
    for t in cleaned:
        pieces = [x.strip() for x in ARTICLE_RE.split(t) if x.strip()]
        split.extend(pieces if len(pieces) > 1 else [t])
    # 合并被网页切碎的短行（不以句末标点结尾的连续短行）
    merged = []
    for t in split:
        if (merged and len(merged[-1]) < 120 and len(t) < 120
                and not re.search(r'[。；：！？」』]$', merged[-1])):
            merged[-1] = merged[-1] + t
        else:
            merged.append(t)
    return [squeeze(t) for t in merged]


HEAD_RE = re.compile(
    r'^(第[一二三四五六七八九十百零〇\d]+[章节条]\s*|'
    r'[一二三四五六七八九十]+、|'
    r'[（(][一二三四五六七八九十\d]+[)）]|'
    r'\d+[\.、]\s*\S|'
    r'(?:一|二|三|四|五|六|七|八|九|十|\d+)\s*[．.])'
)


def to_sections(paras, title):
    sections, cur = [], {'title': '全文', 'paragraphs': []}
    has_article = any(re.match(r'^第[一二三四五六七八九十百零〇\d]+条', p) for p in paras)
    for p in paras:
        is_chapter = bool(CHAPTER_RE.match(p)) and len(p) <= 30
        # 法条型文档：目录区（第一条出现之前）的章名不当节标题
        if is_chapter and has_article and not any(
                re.match(r'^第[一二三四五六七八九十百零〇\d]+条', x) for x in cur['paragraphs']):
            cur['paragraphs'].append(p)
            continue
        if (is_chapter or (len(p) <= 46 and HEAD_RE.match(p))) and not p.endswith(('。', '；', '，')):
            if cur['paragraphs']:
                sections.append(cur)
            cur = {'title': p, 'paragraphs': []}
        else:
            cur['paragraphs'].append(p)
    if cur['paragraphs']:
        sections.append(cur)
    # 法条型文档用「第X条」做章节跳转粒度
    if has_article and len(sections) < 5:
        arts, buf = [], []
        for sec in sections:
            for p in sec['paragraphs']:
                m = re.match(r'^(第[一二三四五六七八九十百零〇\d]+条)', p)
                if m:
                    if buf:
                        arts.append({'title': buf[0][:24], 'paragraphs': buf})
                    buf = [p]
                else:
                    buf.append(p)
        if buf:
            arts.append({'title': buf[0][:24], 'paragraphs': buf})
        return arts
    return sections


PDF_NOISE = re.compile(r'(登录号|用户名|生成时间|号录登|名户用|扫描全能王|扫描创建|版权所有|'
                       r'https?://|www\.|^（20\d\d年\d{1,2}月）$|^中华人民共和国教育部$|^—?附件\d?—?$|^目录$)')
PDF_PAGENO = re.compile(r'^[—\-–\s]*\d{1,3}[—\-–\s]*$')
PDF_HEAD = re.compile(
    r'^(?:第[一二三四五六七八九十百零〇\d]+[章编部]\s*\S{0,20}|[一二三四五六七八九十]+、\S{2,24}|'
    r'（[一二三四五六七八九十]+）\S{1,12}|前言|后记|结语)$')


def pdf_punct(s):
    """PDF 文本常把中文标点抽成半角，统一为全角（不动数字与百分号）。"""
    for a, b in ((',', '，'), (';', '；'), (':', '：'), ('(', '（'), (')', '）'), ('?', '？'), ('!', '！')):
        s = s.replace(a, b)
    return s


def pdf_paragraphs(rel_path, title=''):
    """从官方 PDF 附件提取正文，只做断行合并与排版，不改写内容。"""
    from pypdf import PdfReader
    reader = PdfReader(os.path.join(ROOT, 'public', rel_path))
    txt = '\n'.join(p.extract_text() or '' for p in reader.pages)
    paras, buf = [], ''

    def flush():
        nonlocal buf
        if buf:
            buf = squeeze(pdf_punct(buf))
            if len(re.findall(r'[\u4e00-\u9fa5]', buf)) >= 4:
                paras.append(buf)
            buf = ''

    for raw in txt.split('\n'):
        l = re.sub(r'\s+', '', raw)
        if not l or PDF_NOISE.search(l) or PDF_PAGENO.match(l):
            continue
        if '·' in l or '…' in l or '....' in l:      # 目录引导点
            continue
        if title and l.replace('《', '').replace('》', '') == title:
            continue
        if l in ('中华全国总工会文件', '教育部', '中共中央', '国务院'):
            continue
        if PDF_HEAD.match(l) and not re.search(r'[，。；：、！？]', l):
            flush()
            paras.append(l)
            continue
        if re.match(r'^第[一二三四五六七八九十百零〇\d]+条', l):
            flush()                                  # 每条起新段
        buf += l
        if re.search(r'[。；：！？]$', l):
            flush()
    flush()
    return paras


SPLIT_HEAD = re.compile(
    r'(?<=[。；！？])(?=(?:[一二三四五六七八九十]+、|第[一二三四五六七八九十百零〇\d]+[章条]\s|（[一二三四五六七八九十]+）))')


def tidy(paras, meta):
    """按条目要求做起点/终点截取、勘误与超长段落拆分（只做排版与已注明的OCR校正）。"""
    for old, new in meta.get('fixes', []):
        paras = [p.replace(old, new) for p in paras]
    sm = meta.get('start_marker')
    if sm:
        idx = next((i for i, p in enumerate(paras) if sm in p), None)
        if idx is not None:
            paras = paras[idx:]
            paras[0] = paras[0][paras[0].find(sm):]
    em = meta.get('end_marker')
    if em:
        idx = next((i for i, p in enumerate(paras) if i > 0 and em in p), None)
        if idx is not None:
            paras = paras[:idx]
    out = []
    for p in paras:
        if len(p) > 240:
            out.extend(x.strip() for x in SPLIT_HEAD.split(p) if x.strip())
        else:
            out.append(p)
    return out


def ensure_pdf(meta):
    """把 pdf_only 条目的官方 PDF 下载到 public/ 下（已存在则跳过）。"""
    dst = os.path.join(ROOT, 'public', meta['pdf'])
    if os.path.exists(dst) and os.path.getsize(dst) > 10000:
        return True
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    r = subprocess.run(['curl', '-sL', '--max-time', '60', '-A',
                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
                        meta['pdf_url'], '-o', dst], capture_output=True, text=True)
    return r.returncode == 0 and os.path.exists(dst) and os.path.getsize(dst) > 10000


def write_readable(cid, meta, sections):
    esc = html.escape
    body = []
    for s in sections:
        body.append(f'<h3 id="s{len(body)}">{esc(s["title"])}</h3>')
        for p in s['paragraphs']:
            body.append(f'<p>{esc(p)}</p>')
    note = esc(meta.get('source_note', ''))
    pdf_note = ''
    if meta.get('pdf'):
        pdf_note = (f'<div>原文 PDF：<a href="{esc(meta["pdf_url"])}" target="_blank" rel="noopener noreferrer">'
                    f'{esc(meta["pdf_url"])}</a>；本站已保留原始 PDF 文件（{esc(meta["pdf"])}），'
                    f'并将 PDF 正文按原顺序排入下方各节。</div>')
    doc = f'''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(meta['name'])} - 职教通原文备份</title>
<style>
body{{max-width:820px;margin:0 auto;padding:20px 18px 60px;font:16px/1.9 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#222}}
h1{{font-size:21px;line-height:1.5}} h3{{font-size:17px;margin:26px 0 10px;color:#c2590a;border-left:4px solid #f60;padding-left:10px}}
p{{margin:0 0 12px;text-indent:2em}} .meta{{background:#fff7ef;border:1px solid #ffd9b8;border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.8;color:#6b5545}}
.meta a{{color:#c2590a;word-break:break-all}} .warn{{color:#b3261e}}
</style></head><body>
<h1>{esc(meta['name'])}</h1>
<div class="meta">
<div>发布机关：{esc(meta['dept'])}　文号：{esc(meta['docno'] or '未标注')}　发布日期：{esc(meta['date'] or '待核实')}</div>
<div>官方来源：<a href="{esc(meta['url'])}" target="_blank" rel="noopener noreferrer">{esc(meta['url'])}</a></div>
<div>资料性质：{esc({'law': '国家法律', 'policy': '政策文件', 'report': '研究/行业报告', 'whitepaper': '官方白皮书'}[meta['kind']])}</div>
<div>来源说明：本页为官方公开网页/PDF 正文的本地备份，仅去除导航、页眉页脚与排版噪声，未改写内容。</div>
{pdf_note}
{f'<div class="warn">备注：{note}</div>' if note else ''}
</div>
{''.join(body)}
</body></html>'''
    with open(os.path.join(OUT_HTML, f'{cid}.html'), 'w', encoding='utf-8') as f:
        f.write(doc)


def fetch(meta):
    path = os.path.join(RAW, meta['cid'] + '.html')
    if os.path.exists(path) and os.path.getsize(path) > 3000:
        return open(path, encoding='utf-8', errors='ignore').read(), 'cached'
    r = subprocess.run(['curl', '-sL', '--max-time', '30', '-A',
                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
                        meta['url'], '-o', path], capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(path):
        return '', 'curl-failed'
    raw = open(path, encoding='utf-8', errors='ignore').read()
    if len(raw) < 2000 or '404' in raw[:300]:
        os.remove(path)
        return '', 'http-error'
    return raw, 'ok'


def main():
    sections_out, meta_out = {}, {}
    for meta in DOCS:
        if meta.get('pdf_only'):
            if not ensure_pdf(meta):
                print(f"{meta['cid']} {meta['name'][:22]:24s} PDF 下载失败，需单独处理")
                continue
            raw, how = 'pdf', 'pdf'
            paras = pdf_paragraphs(meta['pdf'], meta.get('pdf_title', ''))
            secs = to_sections(paras, meta['name'])
        else:
            raw, how = fetch(meta)
            if not raw:
                print(f"{meta['cid']} {meta['name'][:22]:24s} 抓取失败({how})，需单独处理")
                continue
            paras = tidy(paragraphs(raw), meta)
            secs = to_sections(paras, meta['name'])
        if meta.get('pdf') and not meta.get('pdf_only') and os.path.exists(os.path.join(ROOT, 'public', meta['pdf'])):
            pp = pdf_paragraphs(meta['pdf'])
            psecs = [{'title': '方案全文｜' + s['title'], 'paragraphs': s['paragraphs']}
                     for s in to_sections(pp, meta['name'])]
            secs.extend(psecs)
            paras += pp
        chars = sum(len(p) for p in paras)
        if chars < 800:
            print(f"{meta['cid']} {meta['name'][:22]:24s} 正文过短 {chars} 字，跳过")
            continue
        write_readable(meta['cid'], meta, secs)
        sections_out[meta['cid']] = secs
        meta_out[meta['cid']] = {k: meta[k] for k in ('cid', 'name', 'dept', 'docno', 'date', 'url', 'kind', 'media')} | {
            'sourceNote': meta.get('source_note', ''),
            'originalHtml': f"documents/policies/{meta['cid']}.html",
            'originalFile': meta.get('pdf', ''),
            'charCount': chars, 'paragraphCount': len(paras), 'sectionCount': len(secs),
        }
        print(f"{meta['cid']} {meta['name'][:22]:24s} {how:7s} {chars:6d} 字 / {len(paras):3d} 段 / {len(secs):2d} 节")
    with open(os.path.join(GEN, 'ima_sections.json'), 'w', encoding='utf-8') as f:
        json.dump(sections_out, f, ensure_ascii=False, indent=1)
    with open(os.path.join(GEN, 'ima_meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta_out, f, ensure_ascii=False, indent=1)
    print(f'\n导入 {len(meta_out)}/{len(DOCS)} 份；章节与元数据已写入 scripts/generated/')


if __name__ == '__main__':
    main()
