import PageContainer from "@shared/ui/PageContainer";
import PageHeader from "@shared/ui/PageHeader";
import styles from "./OfferPage.module.scss";

export default function OfferPage() {
  return (
    <div className="page-wrapper">
      <PageContainer>
        <PageHeader title="Публичная оферта" />
        <article className={styles.card}>
          <p className={styles.note}>
            Черновик. Текст требует проверки и при необходимости доработки перед
            использованием как юридически значимого документа.
          </p>

          <section className={styles.section}>
            <h2 className={styles.heading}>1. Общие положения</h2>
            <p className={styles.text}>
              Настоящий документ является публичной офертой Индивидуального
              предпринимателя Сулейманова Сулеймана Курбанкулиевича (далее —
              «Продавец») и содержит условия покупки товаров и/или использования
              сервисов через приложение Leroy (далее — «Сервис»).
            </p>
            <p className={styles.text}>
              Оформление заказа, оплата или иное подтверждение заказа в Сервисе
              означает акцепт настоящей оферты и согласие Покупателя с её
              условиями.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>2. Товар и заказ</h2>
            <p className={styles.text}>
              Информация о товаре, цене, характеристиках, наличии и условиях
              доставки отображается в карточке товара и при оформлении заказа.
              Покупатель обязан проверить состав заказа, цену, адрес и способ
              получения перед оплатой.
            </p>
            <p className={styles.text}>
              Заказ считается оформленным после подтверждения в Сервисе и/или
              успешной оплаты в установленном порядке.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>3. Цена и оплата</h2>
            <p className={styles.text}>
              Цена товара указывается в рублях РФ. Оплата производится способами,
              доступными в Сервисе на момент оформления заказа. В текущей версии
              Сервиса заказ может оплачиваться с внутреннего баланса
              пользователя, если такой способ доступен.
            </p>
            <p className={styles.text}>
              Обязанность Покупателя по оплате считается исполненной в момент
              подтверждения успешного платежа.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>4. Доставка и получение</h2>
            <p className={styles.text}>
              Условия, сроки, стоимость и способ доставки определяются при
              оформлении заказа и зависят от выбранного способа получения,
              адреса, работы службы доставки и иных обстоятельств.
            </p>
            <p className={styles.text}>
              При получении заказа Покупатель проверяет комплектность и внешний
              вид товара. Претензии по видимым недостаткам рекомендуется
              фиксировать в момент получения.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>5. Возврат и обмен</h2>
            <p className={styles.text}>
              Возврат и обмен товаров осуществляются в порядке, предусмотренном
              законодательством Российской Федерации и условиями Сервиса. Для
              оформления обращения Покупатель может связаться с Продавцом или
              поддержкой Сервиса, указав номер заказа и причину обращения.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>6. Ответственность</h2>
            <p className={styles.text}>
              Стороны несут ответственность в соответствии с законодательством
              Российской Федерации. Продавец не несёт ответственности за сбои,
              вызванные работой сторонних сервисов, операторов связи, платёжных
              или логистических партнёров, если такие сбои находятся вне разумного
              контроля Продавца.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>7. Персональные данные</h2>
            <p className={styles.text}>
              Оформляя заказ, Покупатель предоставляет данные, необходимые для
              обработки заказа, оплаты, доставки, связи и исполнения обязательств
              по настоящей оферте. Обработка данных осуществляется в объёме,
              необходимом для работы Сервиса и исполнения заказа.
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.heading}>8. Реквизиты Продавца</h2>
            <dl className={styles.details}>
              <div className={styles.detailRow}>
                <dt>Продавец</dt>
                <dd>ИП Сулейманов Сулейман Курбанкулиевич</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>ИНН</dt>
                <dd>052999896127</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>ОГРНИП</dt>
                <dd>319057100013711</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Телефон</dt>
                <dd>
                  <a className={styles.link} href="tel:+79931494350">
                    8 993 149-43-50
                  </a>
                </dd>
              </div>
            </dl>
          </section>
        </article>
      </PageContainer>
    </div>
  );
}
