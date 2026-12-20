from datetime import date, timedelta
from sqlalchemy.orm import Session

from app.models import (
    User,
    UserRole,
    Admin,
    LibraryMember,
    BookCategory,
    Book,
    BookStatus,
    BookTransaction,
    TransactionStatus,
    Notification,
    NotificationType,
    LibrarySettings,
    AuditLog,
)
from app.security import hash_password
from app.services.qr_service import generate_book_qr


CATEGORIES_DATA = [
    ("Educational Books", "ಶೈಕ್ಷಣಿಕ ಪುಸ್ತಕಗಳು", "تعلیمی کتابیں", "School, college, and foundational learning resources", "#0F5132"),
    ("Competitive Examination Books", "ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷಾ ಪುಸ್ತಕಗಳು", "مسابقتی امتحانات کی کتابیں", "KPSC, UPSC, SSC, Banking, and Railway exam preparation", "#1D4ED8"),
    ("Science and Technology", "ವಿಜ್ಞಾನ ಮತ್ತು ತಂತ್ರಜ್ಞಾನ", "سائنس اور ٹیکنالوجی", "Physics, biology, computing, and rural innovation", "#0369A1"),
    ("Mathematics", "ಗಣಿತ", "ریاضی", "Arithmetic, algebra, geometry, and logical reasoning", "#4338CA"),
    ("History", "ಇತಿಹಾಸ", "تاریخ", "Indian, Karnataka, and world history", "#9A3412"),
    ("Literature", "ಸಾಹಿತ್ಯ", "ادب", "Novels, poetry, drama, and classic stories", "#7E22CE"),
    ("Kannada Books", "ಕನ್ನಡ ಪುಸ್ತಕಗಳು", "کنڑ کتابیں", "Classic and modern Kannada literature and essays", "#B45309"),
    ("Urdu Books", "ಉರ್ದು ಪುಸ್ತಕಗಳು", "اردو کتابیں", "Urdu poetry, prose, history, and educational works", "#047857"),
    ("English Books", "ಇಂಗ್ಲಿಷ್ ಪುಸ್ತಕಗಳು", "انگریزی کتابیں", "Spoken English, grammar, and English literature", "#334155"),
    ("Children's Books", "ಮಕ್ಕಳ ಪುಸ್ತಕಗಳು", "بچوں کی کتابیں", "Illustrated tales, morals, and activity books for children", "#BE185D"),
    ("General Knowledge", "ಸಾಮಾನ್ಯ ಜ್ಞಾನ", "معلومات عامہ", "Encyclopedias, current affairs, and India yearbook", "#0F766E"),
    ("Agriculture and Rural Development", "ಕೃಷಿ ಮತ್ತು ಗ್ರಾಮೀಣಾಭಿವೃದ್ಧಿ", "زراعت اور دیہی ترقی", "Organic farming, horticulture, dairy, and Gram Panchayat schemes", "#15803D"),
]

MEMBERS_DATA = [
    ("Ramesh Patil", "9876500001", "Shanthinagar", "House No. 14, Near Hanuman Temple, Shanthinagar", "ramesh.patil@example.com"),
    ("Fatima Begum", "9876500002", "Shanthinagar", "Ward 2, Masjid Road, Shanthinagar", "fatima.begum@example.com"),
    ("Basavaraj Kulkarni", "9876500003", "Laxmipur", "Main Bazaar Cross, Laxmipur", "basavaraj.k@example.com"),
    ("Lakshmi Devi", "9876500004", "Shanthinagar", "Plot 9, Anganwadi Lane, Shanthinagar", "lakshmi.devi@example.com"),
    ("Imran Khan", "9876500005", "Nandihalli", "Station Road, Nandihalli", "imran.khan@example.com"),
    ("Savita Gowda", "9876500006", "Laxmipur", "School Backside, Ward 4, Laxmipur", "savita.gowda@example.com"),
]

BOOKS_DATA = [
    # (title, author, publisher, isbn, category_name, language, year, rack, description)
    ("Malegalalli Madumagalu", "Kuvempu", "Udayaravi Prakashana", "9788189328014", "Kannada Books", "Kannada", 1967, "A-01", "Celebrated Jnanpith-winning epic novel set in the lush Malnad hills of Karnataka."),
    ("Wings of Fire", "A.P.J. Abdul Kalam", "Universities Press", "9788173711466", "English Books", "English", 1999, "A-02", "Inspiring autobiography of India's Missile Man and former President."),
    ("India's Struggle for Independence", "Bipan Chandra", "Penguin India", "9780140107814", "History", "English", 1988, "B-01", "Comprehensive historical account of the Indian freedom movement."),
    ("Indian Polity", "M. Laxmikanth", "McGraw Hill", "9789355325358", "Competitive Examination Books", "English", 2023, "B-02", "Essential reference book on the Constitution of India for UPSC and KPSC aspirants."),
    ("Diwan-e-Ghalib", "Mirza Ghalib", "Maktaba Jamia", "9788175870017", "Urdu Books", "Urdu", 1841, "C-01", "Timeless collection of classical Urdu ghazals and poetry by Mirza Ghalib."),
    ("Organic Farming Handbook for Indian Villages", "Dr. Narayan Reddy", "Navakarnataka", "9788184671124", "Agriculture and Rural Development", "English", 2020, "D-01", "Practical methods for sustainable farming, composting, drip irrigation, and soil health."),
    ("Krishi Vignana Mattu Savayava Besaya", "Dr. S. V. Patil", "Prasaranga", "9788193124056", "Agriculture and Rural Development", "Kannada", 2021, "D-02", "Kannada guide on modern horticulture, millets, and rainwater harvesting."),
    ("Mookajjiya Kanasugalu", "K. Shivaram Karanth", "SBS Publishers", "9788184670417", "Kannada Books", "Kannada", 1968, "A-03", "Jnanpith award-winning philosophical novel reflecting rural wisdom and Indian culture."),
    ("Quantitative Aptitude", "R.S. Aggarwal", "S. Chand", "9789352534029", "Mathematics", "English", 2022, "B-03", "Complete workbook for arithmetic, algebra, and competitive exam math practice."),
    ("A Brief History of Time", "Stephen Hawking", "Bantam Books", "9780553380163", "Science and Technology", "English", 1988, "E-01", "Accessible journey through cosmology, black holes, and the origins of the universe."),
    ("Panchatantra Stories", "Vishnu Sharma", "Amar Chitra Katha", "9788184820416", "Children's Books", "English", 2019, "F-01", "Classic Indian moral fables beautifully adapted for young readers."),
    ("Chinnada Hakki — Makkala Kathegalu", "Panje Mangesh Rao", "Karnataka Sahitya", "9788190441203", "Children's Books", "Kannada", 2018, "F-02", "Delightful bedtime stories and poems in simple Kannada for village children."),
    ("Bang-e-Dra", "Allama Iqbal", "Idara Adab-e-Urdu", "9788186264102", "Urdu Books", "Urdu", 1924, "C-02", "Famous Urdu poetry anthology celebrating knowledge, courage, and humanity."),
    ("General Knowledge 2025", "Manohar Pandey", "Arihant Publications", "9789359981234", "General Knowledge", "English", 2025, "G-01", "Updated reference on Indian geography, polity, economy, science, and current affairs."),
    ("Gram Panchayat Governance & Rural Schemes", "K. Raghuram", "Rural India Press", "9788192287140", "Agriculture and Rural Development", "English", 2024, "D-03", "Citizen-friendly guide to MGNREGA, Jal Jeevan Mission, and Panchayati Raj institutions."),
    ("NCERT Science Class 10 Handbook", "NCERT Editorial", "NCERT", "9788174506368", "Educational Books", "English", 2023, "E-02", "Clear explanations and diagrams for SSLC and board exam students."),
    ("Urdu Qawaid aur Insha", "Prof. Abdul Haque", "National Council for Urdu", "9788175870987", "Educational Books", "Urdu", 2021, "C-03", "Practical guide to Urdu grammar, essay writing, and comprehension."),
    ("Karvalo", "K. P. Poornachandra Tejaswi", "Pustaka Prakashana", "9788184670899", "Literature", "Kannada", 1980, "A-04", "Beloved Kannada mystery-adventure novel blending science, nature, and humor."),
    ("Malgudi Days", "R. K. Narayan", "Indian Thought Pub.", "9788185986173", "Literature", "English", 1943, "A-05", "Warm and witty short stories capturing everyday life in South India."),
    ("KPSC KAS Prelims Guide", "Chanakya Academy", "Sapna Book House", "9789389234112", "Competitive Examination Books", "Kannada", 2024, "B-04", "Structured preparation material for Karnataka state civil service examinations."),
    # --- 80 Additional Authentic Panchayat Library Books (GPL-B-0021 to GPL-B-0100) ---
    # Kannada Books
    ("Bettada Jeeva", "K. Shivaram Karanth", "SBS Publishers", "9788184670110", "Kannada Books", "Kannada", 1943, "A-06", "Classic Kannada novel portraying the resilience and dignity of rural life in Dakshina Kannada."),
    ("Chomana Dudi", "K. Shivaram Karanth", "SBS Publishers", "9788184670127", "Kannada Books", "Kannada", 1933, "A-07", "Landmark social novel highlighting agrarian inequality and human hope."),
    ("Grihabhanga", "S. L. Bhyrappa", "Sahitya Bhandara", "9788189165017", "Kannada Books", "Kannada", 1970, "A-08", "Poignant portrayal of a village family navigating hardship and courage."),
    ("Vamshavruksha", "S. L. Bhyrappa", "Sahitya Bhandara", "9788189165024", "Kannada Books", "Kannada", 1965, "A-09", "Award-winning Kannada novel exploring tradition, morality, and family legacy."),
    ("Parva", "S. L. Bhyrappa", "Sahitya Bhandara", "9788189165031", "Kannada Books", "Kannada", 1979, "A-10", "Realistic, human-centered retelling of the Mahabharata epic."),
    ("Samskara", "U. R. Ananthamurthy", "Akshara Prakashana", "9788189165048", "Kannada Books", "Kannada", 1965, "A-11", "Iconic modern Kannada novel questioning rigid social customs."),
    ("Jugari Cross", "K. P. Poornachandra Tejaswi", "Pustaka Prakashana", "9788184670905", "Kannada Books", "Kannada", 1994, "A-12", "Fast-paced thriller set in the cardamom estates of Karnataka's Western Ghats."),
    ("Chidambara Rahasya", "K. P. Poornachandra Tejaswi", "Pustaka Prakashana", "9788184670912", "Kannada Books", "Kannada", 1985, "A-13", "Mystery and social satire exploring science, superstition, and rural politics."),
    ("Mankuthimmana Kagga", "D. V. Gundappa", "Kavyalaya Publishers", "9788170670112", "Kannada Books", "Kannada", 1943, "A-14", "Timeless collection of 945 Kannada philosophical verses on life and wisdom."),
    ("Naku Tanti", "D. R. Bendre", "Manohara Granthamala", "9788185728014", "Kannada Books", "Kannada", 1964, "A-15", "Jnanpith-winning Kannada poetry collection celebrating nature and spirituality."),
    ("Kusumabale", "Devanoora Mahadeva", "Abhinava", "9788190112341", "Kannada Books", "Kannada", 1988, "A-16", "Masterpiece of Kannada dalit literature written in lyrical village dialect."),
    ("Durgaasthamana", "Ta. Ra. Su.", "Hemanta Sahitya", "9788184671018", "Kannada Books", "Kannada", 1982, "A-17", "Historical Kannada novel chronicling the valiant history of Chitradurga."),
    ("Sri Ramayana Darshanam", "Kuvempu", "Udayaravi Prakashana", "9788189328021", "Kannada Books", "Kannada", 1949, "A-18", "Kuvempu's monumental Kannada epic retelling the Ramayana with modern humanism."),
    # Urdu Books
    ("Bal-e-Jibril", "Allama Iqbal", "Idara Adab-e-Urdu", "9788186264119", "Urdu Books", "Urdu", 1935, "C-04", "Celebrated Urdu poetry book inspiring self-realization and intellectual awakening."),
    ("Kulliyat-e-Mir", "Mir Taqi Mir", "Maktaba Jamia", "9788175870208", "Urdu Books", "Urdu", 1811, "C-05", "Collected classical ghazals of the legendary Urdu poet Mir Taqi Mir."),
    ("Umrao Jaan Ada", "Mirza Hadi Ruswa", "National Council for Urdu", "9788175870215", "Urdu Books", "Urdu", 1899, "C-06", "Classic Urdu novel depicting 19th-century Lucknow culture and literature."),
    ("Godaan (Urdu Edition)", "Munshi Premchand", "Maktaba Jamia", "9788175870222", "Urdu Books", "Urdu", 1936, "C-07", "Unforgettable classic on the struggles and resilience of Indian peasant families."),
    ("Aag Ka Darya", "Qurratulain Hyder", "Educational Publishing House", "9788175870239", "Urdu Books", "Urdu", 1959, "C-08", "Sweeping Urdu novel spanning two millennia of Indian civilization and harmony."),
    ("Toba Tek Singh aur Digar Afsane", "Saadat Hasan Manto", "Idara Adab-e-Urdu", "9788175870246", "Urdu Books", "Urdu", 1955, "C-09", "Poignant short stories reflecting humanity during the Partition era."),
    ("Kulliyat-e-Faiz", "Faiz Ahmed Faiz", "Maktaba Jamia", "9788175870253", "Urdu Books", "Urdu", 1984, "C-10", "Complete poetic works of Faiz celebrating justice, peace, and human dignity."),
    ("Muqaddama-e-Sher-o-Shairi", "Altaf Hussain Hali", "National Council for Urdu", "9788175870260", "Urdu Books", "Urdu", 1893, "C-11", "Foundational work of Urdu literary criticism and poetic ethics."),
    # English Books
    ("The Discovery of India", "Jawaharlal Nehru", "Penguin India", "9780143031031", "English Books", "English", 1946, "A-19", "Rich narrative exploring India's cultural heritage, philosophy, and freedom struggle."),
    ("My Experiments with Truth", "Mahatma Gandhi", "Navajivan Trust", "9788172290085", "English Books", "English", 1927, "A-20", "Autobiography of Mahatma Gandhi on truth, non-violence, and village self-reliance."),
    ("Ignited Minds", "A.P.J. Abdul Kalam", "Penguin India", "9780143424123", "English Books", "English", 2002, "A-21", "Motivational guide encouraging India's youth toward innovation and nation-building."),
    ("Train to Pakistan", "Khushwant Singh", "Penguin India", "9780143065883", "English Books", "English", 1956, "A-22", "Moving story set in a small border village during the 1947 Partition."),
    ("The Guide", "R. K. Narayan", "Indian Thought Pub.", "9788185986074", "English Books", "English", 1958, "A-23", "Sahitya Akademi Award-winning novel set in the fictional town of Malgudi."),
    ("Atomic Habits", "James Clear", "Random House", "9781847941831", "English Books", "English", 2018, "A-24", "Practical handbook for building positive daily habits and breaking bad ones."),
    ("The Alchemist", "Paulo Coelho", "HarperCollins", "9780062315007", "English Books", "English", 1988, "A-25", "Inspiring philosophical fable about following one's dreams and purpose."),
    ("High School English Grammar", "Wren & Martin", "S. Chand", "9789352530144", "English Books", "English", 2022, "A-26", "Classic grammar and composition guide for students and job aspirants."),
    # Competitive Examination Books
    ("Certificate Physical and Human Geography", "G. C. Leong", "Oxford University Press", "9780195628166", "Competitive Examination Books", "English", 2020, "B-05", "Essential physical geography text for UPSC, KPSC, and state civil services."),
    ("Indian Economy", "Ramesh Singh", "McGraw Hill", "9789355324214", "Competitive Examination Books", "English", 2024, "B-06", "Clear overview of India's economy, budget, banking, and rural schemes."),
    ("A Brief History of Modern India", "Rajiv Ahir (Spectrum)", "Spectrum Books", "9788179308196", "Competitive Examination Books", "English", 2023, "B-07", "Compact modern Indian history reference favored by competitive exam candidates."),
    ("Environment and Ecology", "Shankar IAS Academy", "Shankar IAS", "9789389234990", "Competitive Examination Books", "English", 2023, "B-08", "Comprehensive guide to biodiversity, climate change, and environmental laws."),
    ("A Modern Approach to Verbal & Non-Verbal Reasoning", "R. S. Aggarwal", "S. Chand", "9789352832163", "Competitive Examination Books", "English", 2022, "B-09", "Practice workbook for SSC, Banking, Railway, and KPSC reasoning sections."),
    ("Karnataka Geography & History (KPSC Special)", "Ranganath", "Sapna Book House", "9789389234129", "Competitive Examination Books", "Kannada", 2024, "B-10", "Dedicated Kannada reference on Karnataka's districts, rivers, and heritage."),
    ("FDA & SDA Exam Complete Guide", "Spardha Vijetha", "Spardha Publications", "9789389234136", "Competitive Examination Books", "Kannada", 2024, "B-11", "Targeted preparation book for Karnataka FDA, SDA, and Panchayat PDO exams."),
    ("Panchayat Development Officer (PDO) Handbook", "Chanakya Academy", "Sapna Book House", "9789389234143", "Competitive Examination Books", "Kannada", 2024, "B-12", "Complete study guide covering Karnataka Gram Swaraj and Panchayat Raj Act."),
    ("Lucent's General Science", "Ravi Bhushan", "Lucent Publications", "9789384761547", "Competitive Examination Books", "English", 2023, "B-13", "Concise physics, chemistry, and biology revision notes for government exams."),
    # Educational Books
    ("NCERT Mathematics Class 10", "NCERT Editorial", "NCERT", "9788174506344", "Educational Books", "English", 2023, "E-03", "Official SSLC/CBSE Class 10 mathematics textbook with solved exercises."),
    ("NCERT Social Science — India and Contemporary World", "NCERT Editorial", "NCERT", "9788174507075", "Educational Books", "English", 2023, "E-04", "Engaging world and Indian history textbook for high school students."),
    ("Karnataka SSLC Science Guide (Kannada Medium)", "Navakarnataka Editorial", "Navakarnataka", "9788184675016", "Educational Books", "Kannada", 2024, "E-05", "Student-friendly Kannada medium guide covering SSLC physics, chemistry, and biology."),
    ("Kannada Vyakarana Darshana", "D. L. Narasimhachar", "Prasaranga", "9788193124100", "Educational Books", "Kannada", 2019, "E-06", "Foundational Kannada grammar and composition reference for students and teachers."),
    ("Basic Computer Literacy for Rural Youth", "R. Venkatesh", "TechIndia Press", "9789384761998", "Educational Books", "English", 2024, "E-07", "Step-by-step introduction to computers, digital payments, and e-governance portals."),
    ("Urdu Nisab Class 10", "Karnataka Textbook Society", "KTBS", "9788175871106", "Educational Books", "Urdu", 2023, "C-12", "Official Class 10 Urdu language and literature textbook."),
    ("First Aid & Community Health Guide", "Indian Red Cross", "Red Cross Press", "9788190112990", "Educational Books", "English", 2022, "E-08", "Practical handbook on emergency first aid, maternal care, and village sanitation."),
    ("Spoken English Made Easy (Kannada-English)", "Dr. B. N. Murthy", "Sapna Book House", "9789389234150", "Educational Books", "Kannada", 2023, "E-09", "Everyday English conversation phrases explained clearly in Kannada."),
    # Science and Technology
    ("Cosmos", "Carl Sagan", "Ballantine Books", "9780345539434", "Science and Technology", "English", 1980, "E-10", "Inspiring exploration of astronomy, human curiosity, and the wonders of space."),
    ("The Origin of Species", "Charles Darwin", "Penguin Classics", "9780140439120", "Science and Technology", "English", 1859, "E-11", "Foundational scientific work explaining evolution by natural selection."),
    ("Sapiens: A Brief History of Humankind", "Yuval Noah Harari", "Vintage", "9780099590088", "Science and Technology", "English", 2014, "E-12", "Accessible chronicle of how science, language, and cooperation shaped human society."),
    ("Vijnana Loka (World of Science)", "Dr. H. Narasimhaiah", "Navakarnataka", "9788184675023", "Science and Technology", "Kannada", 2018, "E-13", "Popular Kannada essays promoting scientific temper and rational thinking."),
    ("Solar Energy & Renewable Power for Villages", "Dr. K. Subramanian", "GreenTech India", "9788192287201", "Science and Technology", "English", 2023, "E-14", "Practical guide to rooftop solar, biogas plants, and clean rural energy."),
    ("Python Programming Made Simple", "Yashavant Kanetkar", "BPB Publications", "9789389845006", "Science and Technology", "English", 2024, "E-15", "Beginner-friendly coding book designed for students starting software development."),
    ("Science ke Hairat Angez Karname", "Dr. Iqbal Ahmed", "National Council for Urdu", "9788175871113", "Science and Technology", "Urdu", 2020, "C-13", "Fascinating scientific discoveries and inventions explained clearly in Urdu."),
    # Mathematics
    ("Vedic Mathematics", "Swami Bharati Krishna Tirtha", "Motilal Banarsidass", "9788120801646", "Mathematics", "English", 1965, "B-14", "Mental calculation techniques for faster arithmetic and exam confidence."),
    ("Higher Algebra", "H. S. Hall & S. R. Knight", "Arihant Publications", "9789350945117", "Mathematics", "English", 2019, "B-15", "Classic textbook for mastering algebraic identities, equations, and series."),
    ("The Man Who Knew Infinity", "Robert Kanigel", "Abacus", "9780349104522", "Mathematics", "English", 1991, "B-16", "Inspiring biography of Indian mathematical genius Srinivasa Ramanujan."),
    ("Ganita Sara (Kannada Mathematics Fun)", "V. K. Patil", "Sapna Book House", "9789389234167", "Mathematics", "Kannada", 2021, "B-17", "Puzzles, shortcuts, and real-life math applications for school students."),
    ("Fast Track Objective Arithmetic", "Rajesh Verma", "Arihant Publications", "9789325291522", "Mathematics", "English", 2023, "B-18", "Quick arithmetic tricks and practice sets for competitive examinations."),
    ("Riyazi ke Aasan Tareeqe", "Prof. Mohammad Yunus", "Maktaba Jamia", "9788175871120", "Mathematics", "Urdu", 2019, "C-14", "Easy methods for learning everyday arithmetic and geometry in Urdu."),
    # History
    ("Early India", "Romila Thapar", "Penguin India", "9780143029892", "History", "English", 2002, "B-19", "Authoritative survey of Indian history from earliest times to 1300 CE."),
    ("History of Medieval India", "Satish Chandra", "Orient BlackSwan", "9788125032267", "History", "English", 2007, "B-20", "Balanced chronicle of medieval Indian kingdoms, art, trade, and society."),
    ("A History of South India", "K. A. Nilakanta Sastri", "Oxford University Press", "9780195606867", "History", "English", 1955, "B-21", "Classic account of the Chalukyas, Rashtrakutas, Hoysalas, and Vijayanagara Empire."),
    ("Karnataka Charitre (History of Karnataka)", "Dr. Suryanath U. Kamath", "Jupiter Books", "9788184675030", "History", "Kannada", 2017, "B-22", "Comprehensive Kannada history of Karnataka from ancient dynasties to unification."),
    ("India After Gandhi", "Ramachandra Guha", "Picador India", "9780330505543", "History", "English", 2007, "B-23", "Landmark narrative of independent India's democratic journey and nation-building."),
    ("Tareekh-e-Hind", "Maulana Abul Kalam Azad", "National Council for Urdu", "9788175871137", "History", "Urdu", 2018, "C-15", "Accessible Urdu overview of India's pluralistic history and freedom movement."),
    # Literature
    ("Gitanjali", "Rabindranath Tagore", "Macmillan", "9780143423225", "Literature", "English", 1910, "A-27", "Nobel Prize-winning collection of lyrical poems celebrating devotion and nature."),
    ("The God of Small Things", "Arundhati Roy", "Penguin India", "9780143028574", "Literature", "English", 1997, "A-28", "Booker Prize-winning novel exploring family memory and life in rural Kerala."),
    ("Swami and Friends", "R. K. Narayan", "Indian Thought Pub.", "9788185986005", "Literature", "English", 1935, "A-29", "Delightful tale of childhood friendship, cricket, and school days in Malgudi."),
    ("Godaan", "Munshi Premchand", "Jaico Publishing", "9788172245054", "Literature", "English", 1936, "A-30", "Classic Indian novel honoring the struggles and dignity of rural farmers."),
    ("Kanooru Heggadithi", "Kuvempu", "Udayaravi Prakashana", "9788189328038", "Literature", "Kannada", 1936, "A-31", "Celebrated Kannada classic exploring changing rural traditions in Malnad."),
    ("Sufi aur Sant Shairi", "Dr. Shameem Hanfi", "Idara Adab-e-Urdu", "9788175871144", "Literature", "Urdu", 2016, "C-16", "Anthology of Indian Sufi and Bhakti poetry celebrating universal brotherhood."),
    # Children's Books
    ("Tenali Raman Tales", "Rupa Editorial", "Rupa Publications", "9788129124326", "Children's Books", "English", 2018, "F-03", "Witty and humorous stories of the clever court jester Tenali Raman."),
    ("Akbar and Birbal Stories", "Om Books Editorial", "Om Books International", "9789352762019", "Children's Books", "English", 2019, "F-04", "Beloved folktales highlighting wisdom, fairness, and quick thinking."),
    ("Jataka Tales for Children", "Amar Chitra Katha", "Amar Chitra Katha", "9788184820553", "Children's Books", "English", 2018, "F-05", "Gentle moral stories teaching kindness, honesty, and compassion."),
    ("Grandma's Bag of Stories", "Sudha Murty", "Puffin Books", "9780143333623", "Children's Books", "English", 2012, "F-06", "Heartwarming village stories loved by children across India."),
    ("Chanda Mama — Makkala Kavithegalu", "G. P. Rajarathnam", "Prasaranga", "9788190441210", "Children's Books", "Kannada", 2017, "F-07", "Playful Kannada rhymes and nature poems for early readers."),
    ("Bachon ke Liye Panchatantra", "Maktaba Jamia Editorial", "Maktaba Jamia", "9788175871151", "Children's Books", "Urdu", 2019, "C-17", "Illustrated Urdu edition of classic animal fables with moral lessons."),
    # General Knowledge
    ("Manorama Yearbook 2025", "Malayala Manorama", "Manorama Press", "9789389234204", "General Knowledge", "English", 2025, "G-02", "Annual encyclopedia covering national, international, science, and sports facts."),
    ("India 2025 Reference Annual", "Publications Division", "Govt. of India", "9788123029917", "General Knowledge", "English", 2025, "G-03", "Official handbook on Indian ministries, schemes, geography, and statistics."),
    ("Karnataka Darshana — GK Guide", "K. S. Patil", "Sapna Book House", "9789389234211", "General Knowledge", "Kannada", 2024, "G-04", "Comprehensive Kannada guide to Karnataka culture, tourism, and administration."),
    ("Maloomat-e-Aama Handbook", "Anjuman Press", "Educational Publishing House", "9788175871168", "General Knowledge", "Urdu", 2023, "C-18", "Everyday general knowledge, world geography, and Indian civics in Urdu."),
    # Agriculture and Rural Development
    ("Natural Farming (Zero Budget Techniques)", "Subhash Palekar", "Natural Farming Press", "9788192287300", "Agriculture and Rural Development", "English", 2019, "D-04", "Field-tested techniques for chemical-free, low-cost natural farming in India."),
    ("Dairy Farming & Animal Husbandry Guide", "Dr. G. C. Banerjee", "Oxford & IBH", "9788120415522", "Agriculture and Rural Development", "English", 2020, "D-05", "Practical handbook on cattle health, fodder management, and village dairy cooperatives."),
    ("Millets (Siridhanya) Cultivation & Nutrition", "Dr. Khader Vali", "Navakarnataka", "9788184675047", "Agriculture and Rural Development", "Kannada", 2022, "D-06", "Guide to growing drought-resilient millets and improving family nutrition."),
    ("Jal Jeevan & Watershed Management", "K. V. Rao", "Rural India Press", "9788192287317", "Agriculture and Rural Development", "English", 2023, "D-07", "Community strategies for check dams, borewell recharge, and clean drinking water."),
    ("Self-Help Groups & Rural Entrepreneurship", "M. Saraswathi", "NABARD Press", "9788192287324", "Agriculture and Rural Development", "English", 2022, "D-08", "Practical manual for women's SHGs, micro-enterprises, and cooperative marketing."),
    ("Hainugariyathe mattu Kukutopalana (Dairy & Poultry)", "Dr. R. M. Kulkarni", "UAS Dharwad Press", "9788193124209", "Agriculture and Rural Development", "Kannada", 2021, "D-09", "Kannada guide to profitable dairy, sheep, and poultry farming for smallholders."),
    ("Ziraat aur Jadeed Kheti (Modern Agriculture)", "Dr. Saleemuddin", "National Council for Urdu", "9788175871175", "Agriculture and Rural Development", "Urdu", 2021, "C-19", "Urdu handbook on drip irrigation, soil testing, and high-yield crop rotation."),
]


def seed_database(db: Session) -> None:
    """Idempotently populate initial sample data on an empty database."""
    if db.query(LibrarySettings).count() == 0:
        db.add(LibrarySettings())
        db.commit()

    # Seed Admin if absent
    admin_user = db.query(User).filter(User.username == "admin").first()
    if not admin_user:
        admin_user = User(
            username="admin",
            email="librarian@panchayatlibrary.in",
            password_hash=hash_password("Admin@123"),
            role=UserRole.ADMIN,
            is_active=True,
        )
        db.add(admin_user)
        db.flush()
        admin_profile = Admin(
            user_id=admin_user.id,
            employee_code="GPL-A-001",
            full_name="Shankarappa Hiremath",
            designation="Chief Panchayat Librarian",
            phone="9845000000",
        )
        db.add(admin_profile)
        db.commit()
    else:
        admin_profile = admin_user.admin_profile

    # Seed Categories
    cat_map: dict[str, BookCategory] = {}
    for name, name_kn, name_ur, desc, color in CATEGORIES_DATA:
        cat = db.query(BookCategory).filter(BookCategory.name == name).first()
        if not cat:
            cat = BookCategory(name=name, name_kn=name_kn, name_ur=name_ur, description=desc, color=color)
            db.add(cat)
            db.flush()
        cat_map[name] = cat
    db.commit()

    # If books already exist, idempotently add any newly defined seed books (with QR codes)
    if db.query(Book).count() > 0:
        existing_titles = {(t, a) for (t, a) in db.query(Book.title, Book.author).all()}
        existing_codes = {c for (c,) in db.query(Book.book_code).all()}
        next_idx = len(existing_codes) + 1
        added = 0
        for title, author, publisher, isbn, cat_name, lang, year, rack, desc in BOOKS_DATA:
            if (title, author) in existing_titles:
                continue
            code = f"GPL-B-{next_idx:04d}"
            while code in existing_codes:
                next_idx += 1
                code = f"GPL-B-{next_idx:04d}"
            book = Book(
                book_code=code,
                title=title,
                author=author,
                publisher=publisher,
                isbn=isbn,
                category_id=cat_map[cat_name].id,
                language=lang,
                publication_year=year,
                description=desc,
                rack_location=rack,
                status=BookStatus.AVAILABLE,
            )
            db.add(book)
            db.flush()
            generate_book_qr(db, book)
            existing_codes.add(code)
            existing_titles.add((title, author))
            next_idx += 1
            added += 1
        if added > 0:
            db.add(
                AuditLog(
                    admin_user_id=admin_user.id,
                    admin_name=admin_profile.full_name,
                    action="CATALOG_EXPANDED",
                    entity_type="SYSTEM",
                    entity_id="SEED",
                    details=f"Added {added} new books with QR codes to the catalog.",
                )
            )
            db.commit()
        return

    members: list[LibraryMember] = []
    for idx, (full_name, mobile, village, address, email) in enumerate(MEMBERS_DATA, start=1):
        code = f"GPL-M-{idx:04d}"
        user = User(
            username=code.lower(),
            email=email,
            password_hash=hash_password("Member@123"),
            role=UserRole.MEMBER,
            is_active=True,
        )
        db.add(user)
        db.flush()
        member = LibraryMember(
            user_id=user.id,
            member_code=code,
            full_name=full_name,
            mobile=mobile,
            village_name=village,
            address=address,
            email=email,
            status="ACTIVE",
        )
        db.add(member)
        db.flush()
        members.append(member)
    db.commit()

    books: list[Book] = []
    for idx, (title, author, publisher, isbn, cat_name, lang, year, rack, desc) in enumerate(BOOKS_DATA, start=1):
        code = f"GPL-B-{idx:04d}"
        book = Book(
            book_code=code,
            title=title,
            author=author,
            publisher=publisher,
            isbn=isbn,
            category_id=cat_map[cat_name].id,
            language=lang,
            publication_year=year,
            description=desc,
            rack_location=rack,
            status=BookStatus.AVAILABLE,
        )
        db.add(book)
        db.flush()
        generate_book_qr(db, book)
        books.append(book)
    db.commit()

    today = date.today()

    # Historical returned transactions spanning recent months for rich analytics
    historical = [
        (0, 0, today - timedelta(days=145), today - timedelta(days=131), today - timedelta(days=133)),
        (1, 1, today - timedelta(days=138), today - timedelta(days=124), today - timedelta(days=125)),
        (2, 2, today - timedelta(days=118), today - timedelta(days=104), today - timedelta(days=102)),
        (3, 3, today - timedelta(days=110), today - timedelta(days=96), today - timedelta(days=98)),
        (4, 4, today - timedelta(days=92), today - timedelta(days=78), today - timedelta(days=80)),
        (5, 0, today - timedelta(days=85), today - timedelta(days=71), today - timedelta(days=72)),
        (6, 5, today - timedelta(days=79), today - timedelta(days=65), today - timedelta(days=64)),
        (1, 2, today - timedelta(days=62), today - timedelta(days=48), today - timedelta(days=50)),
        (8, 3, today - timedelta(days=58), today - timedelta(days=44), today - timedelta(days=46)),
        (10, 1, today - timedelta(days=48), today - timedelta(days=34), today - timedelta(days=36)),
        (12, 4, today - timedelta(days=40), today - timedelta(days=26), today - timedelta(days=28)),
        (18, 5, today - timedelta(days=32), today - timedelta(days=18), today - timedelta(days=20)),
        (0, 3, today - timedelta(days=26), today - timedelta(days=12), today - timedelta(days=13)),
        (9, 2, today - timedelta(days=20), today - timedelta(days=6), today - timedelta(days=7)),
        (13, 0, today - timedelta(days=16), today - timedelta(days=2), today - timedelta(days=3)),
    ]

    tx_counter = 1
    for b_idx, m_idx, iss, due, ret in historical:
        tx = BookTransaction(
            tx_code=f"TXN-{tx_counter:05d}",
            book_id=books[b_idx].id,
            member_id=members[m_idx].id,
            issue_date=iss,
            due_date=due,
            actual_return_date=ret,
            status=TransactionStatus.RETURNED,
            issued_by_admin_id=admin_profile.id,
            returned_by_admin_id=admin_profile.id,
        )
        db.add(tx)
        tx_counter += 1

    # Active & overdue transactions (so dashboard & public register are immediately informative)
    active = [
        (3, 0, today - timedelta(days=20), today - timedelta(days=6), TransactionStatus.OVERDUE),   # Ramesh Patil - overdue
        (5, 0, today - timedelta(days=12), today + timedelta(days=2), TransactionStatus.ISSUED),    # Ramesh Patil - due soon!
        (4, 1, today - timedelta(days=5), today + timedelta(days=9), TransactionStatus.ISSUED),     # Fatima Begum
        (10, 3, today - timedelta(days=18), today - timedelta(days=4), TransactionStatus.OVERDUE),  # Lakshmi Devi - overdue
        (14, 2, today - timedelta(days=3), today + timedelta(days=11), TransactionStatus.ISSUED),   # Basavaraj Kulkarni
        (17, 5, today - timedelta(days=7), today + timedelta(days=7), TransactionStatus.ISSUED),    # Savita Gowda
    ]

    for b_idx, m_idx, iss, due, st in active:
        books[b_idx].status = BookStatus.BORROWED
        tx = BookTransaction(
            tx_code=f"TXN-{tx_counter:05d}",
            book_id=books[b_idx].id,
            member_id=members[m_idx].id,
            issue_date=iss,
            due_date=due,
            status=st,
            issued_by_admin_id=admin_profile.id,
        )
        db.add(tx)
        tx_counter += 1

        # Issue confirmation notification
        db.add(
            Notification(
                user_id=members[m_idx].user_id,
                member_id=members[m_idx].id,
                type=NotificationType.ISSUED,
                title=f"Book Issued: {books[b_idx].title}",
                message=f"'{books[b_idx].title}' ({books[b_idx].book_code}) was issued on {iss.isoformat()}. Expected return date: {due.isoformat()}.",
                is_read=True,
            )
        )

    db.add(
        AuditLog(
            admin_user_id=admin_user.id,
            admin_name=admin_profile.full_name,
            action="SYSTEM_SEED",
            entity_type="SYSTEM",
            entity_id="INIT",
            details="Initialized Panchayat Digital Library with 12 categories, 20 books, QR codes, and 6 sample members.",
        )
    )
    db.commit()
