import PageContainer from "@shared/ui/PageContainer";
import PageHeader from "@shared/ui/PageHeader";
import styles from "./RequisitesPage.module.scss";

const REQUISITES = [
  { label: "Статус", value: "Индивидуальный предприниматель, действующий" },
  { label: "ФИО", value: "Сулейманов Сулейман Курбанкулиевич" },
  { label: "ИНН", value: "052999896127" },
  { label: "ОГРНИП", value: "319057100013711" },
  { label: "Телефон", value: "8 993 149-43-50", href: "tel:+79931494350" },
];

export default function RequisitesPage() {
  return (
    <div className="page-wrapper">
      <PageContainer>
        <PageHeader title="Реквизиты" />
        <div className={styles.card}>
          <dl className={styles.list}>
            {REQUISITES.map((item) => (
              <div key={item.label} className={styles.row}>
                <dt className={styles.label}>{item.label}</dt>
                <dd className={styles.value}>
                  {item.href ? (
                    <a className={styles.link} href={item.href}>
                      {item.value}
                    </a>
                  ) : (
                    item.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </PageContainer>
    </div>
  );
}
