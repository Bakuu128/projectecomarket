function activateCoupon() {

    const input =
        document.getElementById("promocode");

    const code = input.value;

    // Здесь можно получать информацию
    // о новом клиенте из аккаунта пользователя
    const isNewCustomer = true;

    const result =
        applyPromocode(code, isNewCustomer);


    const resultElement =
        document.getElementById("couponResult");


    if (!result.success) {

        resultElement.textContent =
            result.message;

        return;
    }


    // Показываем информацию
    resultElement.textContent =
        result.message;


    document.getElementById("oldTotal")
        .textContent =
        result.oldTotal.toFixed(2);


    document.getElementById("discount")
        .textContent =
        result.discountAmount.toFixed(2);


    document.getElementById("newTotal")
        .textContent =
        result.newTotal.toFixed(2);
}