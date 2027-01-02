import type { ReactNode } from "react";

/** What it says has to match what the app stores and sends. */
export function PrivacyPolicy() {
  return (
    <div className="rounded-20 bg-surface p-5 text-meta font-normal [line-break:strict] [overflow-wrap:anywhere]">
      <p>
        Studio.Suiro（以下「当方」といいます。）は、当方が提供するサービス「wynd」（以下「本サービス」といいます。）における利用者に関する情報（個人情報を含みます。以下「利用者情報」といいます。）の取扱いについて、以下のとおりプライバシーポリシー（以下「本ポリシー」といいます。）を定めます。
      </p>
      <Section title="第1条（法令の遵守）">
        <p>
          当方は、個人情報の保護に関する法律（以下「個人情報保護法」といいます。）その他の関係法令を遵守し、利用者情報を適切に取り扱います。
        </p>
      </Section>
      <Section title="第2条（取得する情報）">
        <p>当方は、本サービスの提供にあたり、以下の情報を取得します。</p>
        <Numbered>
          <li>
            <span className="text-control font-medium">
              アカウントおよびお問い合わせに関する情報
            </span>
            <p>
              メールアドレス、ログインに関する記録ならびにお問い合わせ時の氏名および内容
            </p>
          </li>
          <li>
            <span className="text-control font-medium">
              本サービスの利用に関する情報
            </span>
            <p>
              保存した店舗、チェックインの日時、メモおよび登録のために入力した店舗の情報
            </p>
          </li>
          <li>
            <span className="text-control font-medium">
              店舗のInstagramのアカウントに関する情報
            </span>
            <p>
              利用者が入力したURLまたは当方による店舗の調査で把握したアカウント名ならびに当該アカウントがプロアカウントである場合に公開されている表示名、紹介文およびプロフィール画像
            </p>
          </li>
          <li>
            <span className="text-control font-medium">位置情報</span>
            <p>端末の現在地および地図の表示範囲</p>
          </li>
          <li>
            <span className="text-control font-medium">
              端末および通信に関する情報
            </span>
            <p>
              Cookie等の識別子、IPアドレス、ブラウザの種類、閲覧したページのURL（検索した語句を含みます。）、アクセス日時およびメールの送信に関する記録
            </p>
          </li>
        </Numbered>
        <p>
          ログインせずに店舗の保存またはチェックインを行った場合も、当方は端末ごとに付与する識別子とともにその記録を保存します。当該記録は、利用者がログインした時点でアカウントに引き継がれます。
        </p>
      </Section>
      <Section title="第3条（利用目的）">
        <p>当方は、取得した情報を以下の目的で利用します。</p>
        <Numbered>
          <li>本サービスの提供、維持および改善のため</li>
          <li>ログイン時の本人確認およびログイン用メールの送信のため</li>
          <li>現在地および地図の表示範囲に応じた店舗情報を表示するため</li>
          <li>
            利用者が登録した店舗の情報をもとに店舗のページを作成し、公開するため
          </li>
          <li>
            店舗のInstagramのアカウントに関する情報により、店舗の情報を補い、店舗のページを公開するかどうかを判断するため
          </li>
          <li>
            店舗を保存した人数等の統計情報を、個人を特定できない形式で作成および表示するため
          </li>
          <li>不正利用の防止および不具合の調査のため</li>
          <li>お問い合わせおよび開示等の請求への対応のため</li>
          <li>本サービスに関する重要なお知らせのため</li>
        </Numbered>
      </Section>
      <Section title="第4条（位置情報の取扱い）">
        <p>
          当方は、利用者が端末またはブラウザで許可した場合に限り、現在地の情報を取得します。位置情報の提供は、端末またはブラウザの設定により停止することができます。
        </p>
        <p>
          現在地および地図の表示範囲は、ページのURLに含まれる形で当方のサーバーに送信され、アクセスログに記録される場合があります。当該URLを第三者と共有した場合は、これらの情報も共有されます。
        </p>
      </Section>
      <Section title="第5条（Cookie等の利用）">
        <p>
          本サービスは、ログイン状態の維持、利用記録の表示および利便性の向上を目的として、Cookieおよびローカルストレージを使用します。広告配信またはアクセス解析を目的とする第三者のCookieは使用していません。
        </p>
        <p>
          利用者は、ブラウザの設定によりCookie等の無効化または削除を行うことができます。この場合、本サービスの一部機能が利用できなくなり、ログインせずに保存した記録を表示できなくなることがあります。
        </p>
      </Section>
      <Section title="第6条（第三者への提供）">
        <p>
          当方は、以下のいずれかに該当する場合を除き、あらかじめ本人の同意を得ることなく個人情報を第三者に提供しません。
        </p>
        <Numbered>
          <li>法令に基づく場合</li>
          <li>
            人の生命、身体または財産の保護のために必要がある場合であって、本人の同意を得ることが困難であるとき
          </li>
          <li>
            公衆衛生の向上または児童の健全な育成の推進のために特に必要がある場合であって、本人の同意を得ることが困難であるとき
          </li>
          <li>
            国の機関もしくは地方公共団体またはその委託を受けた者が法令の定める事務を遂行することに対して協力する必要がある場合であって、本人の同意を得ることにより当該事務の遂行に支障を及ぼすおそれがあるとき
          </li>
          <li>その他個人情報保護法により認められる場合</li>
        </Numbered>
      </Section>
      <Section title="第7条（外部サービスの利用と外国における取扱い）">
        <p>
          当方は、本サービスの運営にあたり、データの保存、メールの送信等のためにCloudflare,
          Inc.（アメリカ合衆国）が提供するクラウドサービスを利用しています。
        </p>
        <p>
          また、店舗のInstagramのアカウントに関する情報は、Meta Platforms,
          Inc.（アメリカ合衆国）が提供するAPIを通じて取得します。その際、当方は同社に店舗のアカウント名を送信します。利用者のメールアドレス、位置情報、保存した店舗の一覧、チェックインの記録およびメモは送信しません。
        </p>
        <p>
          利用者情報は、日本国外のサーバーに保存される場合があります。当方が利用する設定では保存先が国単位で示されないため、サーバーが所在する国を特定することはできません。本ポリシーの制定時点における主な保存先は、アジア太平洋地域です。
        </p>
      </Section>
      <Section title="第8条（安全管理措置）">
        <p>
          当方は、利用者情報の漏えい、滅失または毀損を防止するため、以下の措置を講じます。
        </p>
        <Numbered>
          <li>通信の暗号化</li>
          <li>ログインに用いる認証情報のハッシュ化</li>
          <li>管理機能を利用できる者の制限</li>
        </Numbered>
        <p>
          また、アメリカ合衆国の個人情報保護制度を把握し、主な保存先の地域を確認したうえで、安全管理措置および秘密保持義務を契約に定める事業者のサービスを利用しています。
        </p>
      </Section>
      <Section title="第9条（保存期間）">
        <p>
          当方は、アカウントに関する情報、保存した店舗、チェックインの記録およびメモを、利用者が削除するまで、または削除の請求への対応が完了するまで保存します。その他の情報は、利用目的の達成に必要な期間に限り保存します。
        </p>
        <p>
          削除された情報も障害復旧用のバックアップに一定期間残る場合があります。
        </p>
      </Section>
      <Section title="第10条（開示、訂正、削除等の請求）">
        <p>
          利用者は、保存した店舗、チェックインの記録およびメモを本サービス上で削除することができます。
        </p>
        <p>
          個人情報保護法に基づく利用目的の通知、開示、訂正、追加、削除、利用停止、消去もしくは第三者提供の停止の請求またはアカウントの削除を希望される場合は、お問い合わせ窓口までご連絡ください。当方は、本人であることを確認のうえ、法令に従い遅滞なく対応します。
        </p>
      </Section>
      <Section title="第11条（外部サイトへのリンク）">
        <p>
          本サービスには、Googleマップ、SNSおよび店舗の公式サイト等の外部サイトへのリンクが含まれます。リンク先における情報の取扱いについては、各サイトのプライバシーポリシーをご確認ください。
        </p>
      </Section>
      <Section title="第12条（本ポリシーの変更）">
        <p>
          当方は、法令の改正または本サービスの内容の変更等に応じて本ポリシーを変更することがあります。変更後の本ポリシーは、法令により本人の同意が必要となる場合を除き、本サービス上に掲載した時点から効力を生じるものとします。重要な変更を行う場合は、あらかじめ本サービス上でお知らせします。
        </p>
      </Section>
      <Section title="第13条（お問い合わせ窓口）">
        <p>
          本ポリシーに関するお問い合わせ、ご請求および苦情は、以下の窓口までご連絡ください。
        </p>
        <dl className="space-y-1">
          <div>
            <dt className="text-control font-medium">事業者名</dt>
            <dd>Studio.Suiro（スタジオ・スイロ）</dd>
          </div>
          <div>
            <dt className="text-control font-medium">連絡先</dt>
            <dd>
              <a
                href="https://www.suiro.ink/contact"
                target="_blank"
                rel="noreferrer"
                className="group relative -my-3 flex min-h-11 w-fit items-center underline underline-offset-4 outline-none active:opacity-70"
              >
                <span className="group-focus-visible:outline-2 group-focus-visible:outline-dock">
                  お問い合わせフォーム
                </span>
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-control font-medium">代表者名および所在地</dt>
            <dd>ご請求に応じて遅滞なくお知らせします。</dd>
          </div>
        </dl>
      </Section>
      <p className="mt-6">制定日：2027年1月2日</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-body-strong font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Numbered({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-1 pl-5">{children}</ol>;
}
