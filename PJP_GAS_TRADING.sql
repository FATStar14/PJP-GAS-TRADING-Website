SET SESSION sql_mode = 'TRADITIONAL';

CREATE DATABASE IF NOT EXISTS pjp_gas_trading;
USE pjp_gas_trading;

/*CUSTOMER TABLE
Stores registered and guest customer contact details.*/
CREATE TABLE IF NOT EXISTS customer (
    CUST_ID INT NOT NULL AUTO_INCREMENT PRIMARY KEY, 
    CUST_NAME VARCHAR(50) NOT NULL,
    CUST_PHNUM VARCHAR(13) NOT NULL UNIQUE,
    CUST_EMAIL VARCHAR(100) NULL UNIQUE,
    CUST_PASS VARCHAR(255) NULL,
	CONSTRAINT chk_cust_name_blank
        CHECK (TRIM(CUST_NAME) <> ''),
    CONSTRAINT chk_cust_phnum
        CHECK (CUST_PHNUM REGEXP '^09[0-9]{2}-[0-9]{3}-[0-9]{4}$'),
    CONSTRAINT chk_cust_email
        CHECK (CUST_EMAIL IS NULL OR CUST_EMAIL REGEXP '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
    CONSTRAINT chk_cust_pass_blank
        CHECK (CUST_PASS IS NULL OR TRIM(CUST_PASS) <> '' OR CUST_PASS REGEXP '^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9	\s])\S{8,}$
')
);

/*PRODUCT TABLE
Maintains the LPG cylinder, refill, burner, and accessory catalog.
chk_prod_price prevents negative pricing values.*/
CREATE TABLE IF NOT EXISTS product (
    PROD_ID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    PROD_NAME VARCHAR(50) NOT NULL UNIQUE,
    PROD_PRICE DECIMAL(10,2) NOT NULL,
    PROD_STOCK_STATUS ENUM('In stock', 'Out of stock') NOT NULL,
    CONSTRAINT chk_prod_name_blank
        CHECK (TRIM(PROD_NAME) <> ''),
    CONSTRAINT chk_prod_price CHECK (PROD_PRICE >= 0.00)
);

/*STAFF TABLE
Stores authorized employee accounts and role-based access levels
('Staff' for order handling, 'Admin' for full system management).*/
CREATE TABLE IF NOT EXISTS staff (
    STF_ID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    STF_NAME VARCHAR(50) NOT NULL,
    STF_ROLE ENUM('Staff', 'Admin') NOT NULL,
    STF_EMAIL VARCHAR(100) NOT NULL UNIQUE,
    STF_PASS VARCHAR(255) NOT NULL,
    
    CONSTRAINT chk_stf_name_blank
        CHECK (TRIM(STF_NAME) <> ''),
    CONSTRAINT chk_stf_email
        CHECK (STF_EMAIL REGEXP '^[A-Za-z0-9._%+-]+@pjpgastrading\\.com$'),
    CONSTRAINT chk_stf_pass_blank
        CHECK (TRIM(STF_PASS) <> '' OR STF_PASS REGEXP '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$')
);

/*ORDERS TABLE
ORDERS TABLE
Records order headers linking a customer and an optional assigned staff member.
STF_ID is nullable and uses ON DELETE SET NULL so historical orders remain intact even if a staff record is removed.
CUST_ID uses ON DELETE RESTRICT to prevent deleting customers with orders.*/
CREATE TABLE IF NOT EXISTS orders (
    ORD_REF_NUM INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    CUST_ID INT NOT NULL,
    STF_ID INT NULL,
    ORD_DATE DATE NOT NULL,
    ORD_TYPE ENUM('Delivery', 'Pick-up') NOT NULL,
    ORD_TOTAL DECIMAL(10, 2) NOT NULL,
    ORD_STATUS ENUM(
        'Pending',
        'Confirmed',
        'Ready for pick-up',
        'Completed',
        'Canceled'
    ) NOT NULL,
    
    CONSTRAINT chk_ord_total CHECK (ORD_TOTAL >= 0.00),
    CONSTRAINT fk_customer_orders
        FOREIGN KEY (CUST_ID) REFERENCES customer(CUST_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_staff_orders
        FOREIGN KEY (STF_ID) REFERENCES staff(STF_ID)
        ON UPDATE CASCADE ON DELETE SET NULL
);

/*ORDER_ITEM TABLE (Associative Entity)
ON DELETE CASCADE removes line items automatically if the parent order is deleted.
ON DELETE RESTRICT prevents deleting products referenced in existing orders.*/
CREATE TABLE IF NOT EXISTS order_item (
    ORD_REF_NUM INT NOT NULL,
    PROD_ID INT NOT NULL,
    ORDITM_QTY INT NOT NULL,
    PRIMARY KEY (ORD_REF_NUM, PROD_ID),
    
    CONSTRAINT chk_orditm_qty CHECK (ORDITM_QTY >= 1),
    CONSTRAINT fk_order_item_orders
        FOREIGN KEY (ORD_REF_NUM) REFERENCES orders(ORD_REF_NUM)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_order_item_product
        FOREIGN KEY (PROD_ID) REFERENCES product(PROD_ID)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

/*DELIVERY TABLE (Weak Entity)*/
CREATE TABLE IF NOT EXISTS delivery (
    ORD_REF_NUM INT NOT NULL PRIMARY KEY,
    DEL_STREET VARCHAR(100) NOT NULL,
    DEL_BRGY VARCHAR(50) NOT NULL,
    DEL_CITY_PROV VARCHAR(50) NOT NULL,
    DEL_LANDMARK VARCHAR(150) NULL,
    DEL_STATUS ENUM('Pending', 'Out for delivery', 'Delivered', 'Failed') NOT NULL,
    CONSTRAINT chk_del_street_blank
        CHECK (TRIM(DEL_STREET) <> ''),
    CONSTRAINT chk_del_brgy_blank
        CHECK (TRIM(DEL_BRGY) <> ''),
    CONSTRAINT chk_del_city_blank
        CHECK (TRIM(DEL_CITY_PROV) <> ''),
    CONSTRAINT chk_del_landmark_blank
        CHECK (DEL_LANDMARK IS NULL OR TRIM(DEL_LANDMARK) <> ''),
    CONSTRAINT fk_delivery_orders
        FOREIGN KEY (ORD_REF_NUM) REFERENCES orders(ORD_REF_NUM)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- 1. Stores the Open/Closed toggle from stock-management.html
CREATE TABLE IF NOT EXISTS store_settings (
    SETTING_KEY VARCHAR(50) PRIMARY KEY,
    SETTING_VALUE VARCHAR(50) NOT NULL
);

INSERT INTO store_settings (SETTING_KEY, SETTING_VALUE)
VALUES ('shop_status', 'open')
ON DUPLICATE KEY UPDATE SETTING_VALUE = SETTING_VALUE;

-- 2. Add numeric stock count alongside PROD_STOCK_STATUS
ALTER TABLE product
ADD COLUMN PROD_STOCK_QTY INT NOT NULL DEFAULT 15 CHECK (PROD_STOCK_QTY >= 0);

SET SQL_SAFE_UPDATES = 0;
UPDATE product SET PROD_STOCK_QTY = 0 WHERE PROD_STOCK_STATUS = 'Out of stock';
SET SQL_SAFE_UPDATES = 1;

/*VIEW_CUSTOMER TABLE
Formats customer IDS and excludes CUST_PASS for security*/
CREATE OR REPLACE VIEW vw_customer AS
SELECT
    CONCAT('C', LPAD(CUST_ID, 4, '0')) AS 'Customer ID',
    CUST_NAME AS 'Customer Name',
    CUST_PHNUM AS 'Customer Phone Number',
    CUST_EMAIL AS 'Customer Email Address'
FROM customer;

/*VIEW_PRODUCT TABLE
Formats Product IDs with readable column names*/
CREATE OR REPLACE VIEW vw_product AS
SELECT
    CONCAT('P', LPAD(PROD_ID, 4, '0')) AS 'Product ID',
    PROD_NAME AS 'Product Name',
    PROD_PRICE AS 'Product Price',
    PROD_STOCK_STATUS AS 'Product Stock Status'
FROM product;

/*VIEW_STAFF TABLE
Formats staff IDS and excludes STF_PASS for security*/
CREATE OR REPLACE VIEW vw_staff AS
SELECT
    CONCAT('S', LPAD(STF_ID, 4, '0')) AS 'Staff ID',
    STF_NAME AS 'Staff Name',
    STF_ROLE AS 'Staff Role',
    STF_EMAIL AS 'Staff Email Address'
FROM staff;

/*VIEW_ORDERS TABLE
Generates prefixed order reference numbers and formats dates*/
CREATE OR REPLACE VIEW vw_orders AS
SELECT
    CONCAT(
        'PJP-',
        CASE orders.ORD_TYPE
            WHEN 'Delivery' THEN 'DEL'
            WHEN 'Pick-up' THEN 'PCK'
        END,
        '-',
        LPAD(orders.ORD_REF_NUM, 4, '0')
    ) AS 'Order Reference Number',
    CONCAT('C', LPAD(orders.CUST_ID, 4, '0')) AS 'Customer ID',
    IF(orders.STF_ID IS NULL, NULL, CONCAT('S', LPAD(orders.STF_ID, 4, '0'))) AS 'Staff ID',
    DATE_FORMAT(orders.ORD_DATE, '%b %d, %Y') AS 'Order Date',
    orders.ORD_TYPE AS 'Order Type',
    orders.ORD_TOTAL AS 'Order Total',
    orders.ORD_STATUS AS 'Order Status'
FROM orders;

/*VW_ORDER_ITEM TABLE
Maps order line items to formatted Order Reference Numbers and Product IDs*/
CREATE OR REPLACE VIEW vw_order_item AS
SELECT
    CONCAT(
        'PJP-',
        CASE orders.ORD_TYPE
            WHEN 'Delivery' THEN 'DEL'
            WHEN 'Pick-up' THEN 'PCK'
        END,
        '-',
        LPAD(order_item.ORD_REF_NUM, 4, '0')
    ) AS 'Order Reference Number',
    CONCAT('P', LPAD(order_item.PROD_ID, 4, '0')) AS 'Product ID',
    order_item.ORDITM_QTY AS 'Quantity'
FROM order_item
INNER JOIN orders ON order_item.ORD_REF_NUM = orders.ORD_REF_NUM
INNER JOIN product ON order_item.PROD_ID = product.PROD_ID;

UPDATE orders
SET ORD_TOTAL = (
    SELECT COALESCE(SUM(order_item.ORDITM_QTY * p.PROD_PRICE), 0.00)
    FROM order_item
    JOIN product p ON order_item.PROD_ID = p.PROD_ID
    WHERE order_item.ORD_REF_NUM = 1
)
WHERE ORD_REF_NUM = 1;

/*VW_DELIVERY TABLE*/
CREATE OR REPLACE VIEW vw_delivery AS
SELECT
    CONCAT('PJP-DEL-', LPAD(delivery.ORD_REF_NUM, 4, '0')) AS 'Order Reference Number',
    delivery.DEL_STREET AS 'Street Address',
    delivery.DEL_BRGY AS 'Barangay',
    delivery.DEL_CITY_PROV AS 'City/Province',
    delivery.DEL_LANDMARK AS 'Landmark',
    delivery.DEL_STATUS AS 'Delivery Status'
FROM delivery
INNER JOIN orders ON delivery.ORD_REF_NUM = orders.ORD_REF_NUM;

DELIMITER //
-- CUSTOMER PROCEDURES
CREATE PROCEDURE sp_update_customer(
    IN p_cust_id INT,
    IN p_cust_name VARCHAR(50),
    IN p_cust_phnum VARCHAR(13),
    IN p_cust_email VARCHAR(100)
)
BEGIN
    IF NOT EXISTS (SELECT 1 FROM customer WHERE CUST_ID = p_cust_id) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Warning: Cannot update - Customer ID does not exist.';
    END IF;
    UPDATE customer
    SET CUST_NAME = p_cust_name,
        CUST_PHNUM = p_cust_phnum,
        CUST_EMAIL = p_cust_email
    WHERE CUST_ID = p_cust_id;
END //

CREATE PROCEDURE sp_delete_customer(IN p_cust_id INT)
BEGIN
    IF NOT EXISTS (SELECT 1 FROM customer WHERE CUST_ID = p_cust_id) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Warning: Cannot delete - Customer ID does not exist.';
    END IF;
    DELETE FROM customer WHERE CUST_ID = p_cust_id;
END //

-- DELIVERY PROCEDURES
CREATE PROCEDURE sp_update_delivery(
    IN p_ord_ref_num INT,
    IN p_del_status VARCHAR(30)
)
BEGIN
    IF NOT EXISTS (SELECT 1 FROM delivery WHERE ORD_REF_NUM = p_ord_ref_num) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Warning: Cannot update - Delivery record does not exist.';
    END IF;
    UPDATE delivery
    SET DEL_STATUS = p_del_status
    WHERE ORD_REF_NUM = p_ord_ref_num;
END //

CREATE PROCEDURE sp_delete_delivery(IN p_ord_ref_num INT)
BEGIN
    IF NOT EXISTS (SELECT 1 FROM delivery WHERE ORD_REF_NUM = p_ord_ref_num) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Warning: Cannot delete - Delivery record does not exist.';
    END IF;
    DELETE FROM delivery WHERE ORD_REF_NUM = p_ord_ref_num;
END //

DELIMITER ;

/* SAMPLE INPUT VALUES */

INSERT INTO customer (CUST_NAME, CUST_PHNUM, CUST_EMAIL, CUST_PASS) VALUES
('Maria Dela Cruz', '0917-472-0983', 'maria.cruz@gmail.com', '$2y$10$hashedpassword001'),
('Ana Santos', '0928-615-3302', 'ana.santos@email.com', '$2y$10$hashedpassword002');

INSERT INTO product (PROD_NAME, PROD_PRICE, PROD_STOCK_STATUS) VALUES
('11 kg LPG Cylinder Brand-new Cylinder', 950.00, 'In stock'),
('5 kg LPG Cylinder Brand-new Cylinder', 590.00, 'In stock'),
('2.7 kg LPG Cylinder Brand-new Cylinder', 400.00, 'In stock'),
('11 kg LPG Cylinder Refill/Exchange', 1300.00, 'In stock'),
('5 kg LPG Cylinder Refill/Exchange', 590.00, 'In stock'),
('2.7 kg LPG Cylinder Refill/Exchange', 330.00, 'In stock'),
('Double Burner', 350.00, 'In stock'),
('Single Burner', 350.00, 'In stock'),
('SuperKalan Burner', 350.00, 'In stock'),
('Gas Regulator w/o Gauge', 350.00, 'In stock'),
('Gas Regulator w/ Gauge', 350.00, 'In stock'),
('Gas Hose (1.8m)', 150.00, 'Out of stock'),
('Gasket (11kg)', 150.00, 'Out of stock'),
('Gasket (2.7kg)', 150.00, 'Out of stock');

INSERT INTO staff (STF_NAME, STF_ROLE, STF_EMAIL, STF_PASS) VALUES
('Nelia San Pablo', 'Admin', 'nelia.sanpablo@pjpgastrading.com', '$2y$10$hashedstaffpass01'),
('Patrick San Pablo', 'Staff', 'patrick.sanpablo@pjpgastrading.com', '$2y$10$hashedstaffpass02');

INSERT INTO orders (CUST_ID, STF_ID, ORD_DATE, ORD_TYPE, ORD_TOTAL, ORD_STATUS) VALUES
(1, 1, '2026-11-20', 'Delivery', 1300.00, 'Completed'),
(2, 2, '2026-11-21', 'Pick-up', 1180.00, 'Ready for pick-up');

INSERT INTO order_item (ORD_REF_NUM, PROD_ID, ORDITM_QTY) VALUES
(1, 1, 1),  -- 1x 11 kg LPG Cylinder Brand-new Cylinder (950.00)
(1, 11, 1), -- 1x Gas Regulator w/ Gauge (350.00) -> Total: 1300.00
(2, 5, 2);  -- 2x 5 kg LPG Cylinder Refill/Exchange (590.00 each) -> Total: 1180.00

INSERT INTO delivery (ORD_REF_NUM, DEL_STREET, DEL_BRGY, DEL_CITY_PROV, DEL_LANDMARK, DEL_STATUS) VALUES
(1, '42 Rizal St.', 'Lolomboy', 'Bocaue, Bulacan', 'Near Barangay Hall', 3);


/* ERROR TESTING
/*
INSERT INTO customer (CUST_ID, CUST_NAME, CUST_PHNUM, CUST_EMAIL, CUST_PASS)
VALUES (10000, 'Jose Rizal', '0918-555-1234', 'jose.rizal@email.com', '$2y$10$hashedpass');

INSERT INTO customer (CUST_NAME, CUST_PHNUM, CUST_EMAIL, CUST_PASS)
VALUES ('Juan Dela Cruz', '09174821904', 'juan.dc@email.com', '$2y$10$hashedpass');

INSERT INTO product (PROD_NAME, PROD_PRICE, PROD_STOCK_STATUS)
VALUES ('LPG Safety Valve', -150.00, 'In stock');

INSERT INTO orders (CUST_ID, STF_ID, ORD_DATE, ORD_TYPE, ORD_TOTAL, ORD_STATUS)
VALUES (999, 1, '2026-11-23', 'Delivery', 950.00, 'Pending');

INSERT INTO orders (CUST_ID, STF_ID, ORD_DATE, ORD_TYPE, ORD_TOTAL, ORD_STATUS)
VALUES (1, 1, '2026-11-23', 'Same-Day Express', 950.00, 'Pending');
*/
UPDATE pjp_gas_trading.staff
SET STF_PASS = '$2b$10$Nkaiejs5r961r1mPI6ZnFejoE7uo5Ap3sreRUmQUMrjCZrGFsyRl6'
WHERE STF_EMAIL = 'patrick.sanpablo@pjpgastrading.com';
SELECT STF_PASS FROM staff;
/*RETRIEVE ALL FORMATTED RECORDS TO CONFIRM OUTPUT ACCURACY*/
SELECT * FROM vw_customer;
SELECT * FROM vw_product;
SELECT * FROM vw_staff;
SELECT * FROM vw_orders;
SELECT * FROM vw_order_item;
SELECT * FROM vw_delivery;