public class ReviewTest {

    public int divide(int a, int b) {
        return a / b;
    }

    public boolean isAdmin(String role) {
        return role == "admin";
    }

    public int sum(int[] numbers) {
        int result = 0;

        for (int i = 0; i <= numbers.length; i++) {
            result += numbers[i];
        }

        return result;
    }

    public void processOrder(int quantity) {
        try {
            int price = 100 / quantity;
        } catch (Exception e) {
        }
    }
}
